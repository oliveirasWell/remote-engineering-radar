import { jsonResponse } from "@/test/http"

import {
  discardResponse,
  fetchWithRetry,
  readJsonResponse,
  SOURCE_MAX_RESPONSE_BYTES,
  SOURCE_REQUEST_TIMEOUT_MS,
} from "./fetch-json"

// About the size of the largest public board measured (OpenAI on Ashby).
const LARGE_BOARD_BYTES = 15_000_000
// pointclickcare on Lever took 19 s to download.
const SLOW_BOARD_DOWNLOAD_MS = 20_000

describe("fetchWithRetry", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("retries transient failures", async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: "temporary" }, 503))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))

    const responsePromise = fetchWithRetry("https://example.com", fetchMock)
    await vi.advanceTimersByTimeAsync(250)
    const response = await responsePromise

    expect(response.ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await expect(readJsonResponse(response)).resolves.toEqual({ ok: true })
  })

  it("retries a 403 without rate-limit headers after 2s and then 5s", async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: "forbidden" }, 403))
      .mockResolvedValueOnce(jsonResponse({ error: "forbidden" }, 403))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))

    const responsePromise = fetchWithRetry("https://example.com", fetchMock)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(4_999)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)

    await expect(readJsonResponse(await responsePromise)).resolves.toEqual({
      ok: true,
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("waits 2s and then 5s after a 429 without Retry-After", async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: "slow down" }, 429))
      .mockResolvedValueOnce(jsonResponse({ error: "slow down" }, 429))
      .mockResolvedValueOnce(jsonResponse({ ok: true }))

    const responsePromise = fetchWithRetry("https://example.com", fetchMock)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5_001)

    await expect(readJsonResponse(await responsePromise)).resolves.toEqual({
      ok: true,
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("returns the 403 after three forbidden attempts", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ error: "forbidden" }, 403))

    const responsePromise = fetchWithRetry("https://example.com", fetchMock)
    await vi.runAllTimersAsync()
    const response = await responsePromise

    expect(response.status).toBe(403)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    await discardResponse(response)
  })

  it.each([400, 401, 404])("does not retry a %i response", async (status) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ error: "rejected" }, status))

    const response = await fetchWithRetry("https://example.com", fetchMock)

    expect(response.status).toBe(status)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await discardResponse(response)
  })

  it("retries a rate-limited 403 after Retry-After", async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 403,
          headers: { "retry-after": "2" },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }))

    const responsePromise = fetchWithRetry("https://example.com", fetchMock)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)

    await expect(readJsonResponse(await responsePromise)).resolves.toEqual({
      ok: true,
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("does not retry before a distant X-RateLimit-Reset", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-08-28T12:00:00Z"))
    const resetAt = Math.floor(Date.now() / 1000) + 60
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": String(resetAt),
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }))

    const response = await fetchWithRetry("https://example.com", fetchMock)

    expect(response.status).toBe(403)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await expect(readJsonResponse(response)).resolves.toEqual({})
  })

  it("discards an unused error response and clears its timeout", async () => {
    vi.useFakeTimers()
    let canceled = false
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            cancel() {
              canceled = true
            },
          }),
          { status: 400 },
        ),
      ),
    )

    const response = await fetchWithRetry("https://example.com", fetchMock)
    const signal = fetchMock.mock.calls.at(-1)?.[1]?.signal
    await discardResponse(response)
    await vi.advanceTimersByTimeAsync(SOURCE_REQUEST_TIMEOUT_MS)

    expect(canceled).toBe(true)
    expect(signal?.aborted).toBe(false)
  })
})

describe("readJsonResponse", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("parses a response within the size limit", async () => {
    await expect(readJsonResponse(jsonResponse({ ok: true }))).resolves.toEqual({
      ok: true,
    })
  })

  it("parses an ATS board that does not fit in 5 MB", async () => {
    const board = { jobs: [{ content: "x".repeat(LARGE_BOARD_BYTES) }] }

    await expect(readJsonResponse(jsonResponse(board))).resolves.toEqual(board)
  })

  it("rejects responses larger than the configured limit", async () => {
    const response = new Response("{}", {
      headers: { "content-length": String(SOURCE_MAX_RESPONSE_BYTES + 1) },
    })

    await expect(readJsonResponse(response)).rejects.toThrow(
      "Source response exceeded the size limit",
    )
  })

  it("enforces the size limit while streaming a dishonest response", async () => {
    let chunksSent = 0
    let canceled = false
    const chunk = new Uint8Array(SOURCE_MAX_RESPONSE_BYTES / 5 + 1)
    const response = new Response(
      new ReadableStream({
        pull(controller) {
          chunksSent += 1
          controller.enqueue(chunk)
        },
        cancel() {
          canceled = true
          return new Promise<void>(() => {})
        },
      }),
      { headers: { "content-length": "2" } },
    )

    await expect(readJsonResponse(response)).rejects.toThrow(
      "Source response exceeded the size limit",
    )
    expect(chunksSent).toBeLessThan(10)
    expect(canceled).toBe(true)
  })

  it("keeps the request timeout active while consuming the body", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"ok":'))
            },
          }),
        ),
    )

    const response = await fetchWithRetry("https://example.com", fetchMock)
    const bodyResult = expect(readJsonResponse(response)).rejects.toMatchObject({
      name: "AbortError",
    })
    await vi.advanceTimersByTimeAsync(SOURCE_REQUEST_TIMEOUT_MS)

    await bodyResult
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
  })

  it("reads a whole board that takes 20 seconds to download", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              setTimeout(() => {
                controller.enqueue(new TextEncoder().encode('{"ok":true}'))
                controller.close()
              }, SLOW_BOARD_DOWNLOAD_MS)
            },
          }),
        ),
    )

    const response = await fetchWithRetry("https://example.com", fetchMock)
    const bodyResult = expect(readJsonResponse(response)).resolves.toEqual({ ok: true })
    await vi.advanceTimersByTimeAsync(SLOW_BOARD_DOWNLOAD_MS)

    await bodyResult
  })
})
