import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { asFetch, jsonResponse } from "@/test/http"
import detail from "./fixtures/posting-detail.json"
import {
  SMARTRECRUITERS_API_BASE_URL,
  SMARTRECRUITERS_PAGE_SIZE,
  SMARTRECRUITERS_SOURCE_NAME,
} from "./constants"
import { normalizeSmartRecruitersJob } from "./normalize-smartrecruiters-job"
import { createSmartRecruitersAdapter } from "./smartrecruiters-adapter"

const NOW = new Date("2026-12-28T00:00:00.000Z")
const COMPANY = detail.company.identifier
const BROKEN_COMPANY = "Broken"

const posting = (id: string, overrides: Record<string, unknown> = {}) => ({
  ...detail,
  id,
  ...overrides,
})

type Posting = ReturnType<typeof posting>

/** Serves one company's list in pages of `pageSize`, and each posting's detail. */
const serve = (postings: Posting[], pageSize = SMARTRECRUITERS_PAGE_SIZE) =>
  vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    const [company, , id] = url.pathname.split("/").slice(3)
    if (company === BROKEN_COMPANY) {
      return jsonResponse({}, 404)
    }
    if (id) {
      return jsonResponse(postings.find((entry) => entry.id === id))
    }
    const offset = Number(url.searchParams.get("offset"))
    return jsonResponse({
      totalFound: postings.length,
      content: postings.slice(offset, offset + pageSize),
    })
  })

const detailIds = (fetchImpl: ReturnType<typeof serve>): string[] =>
  fetchImpl.mock.calls.flatMap(([url]) => /postings\/(\d+)$/.exec(String(url))?.[1] ?? [])

const fetchJobs = (fetchImpl: ReturnType<typeof serve>, companies = [COMPANY]) =>
  createSmartRecruitersAdapter({
    companies,
    fetch: asFetch(fetchImpl),
    logFailures: false,
  }).fetchJobs()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("normalizeSmartRecruitersJob", () => {
  it("normalizes a posting detail without the company boilerplate", () => {
    expect(normalizeSmartRecruitersJob(detail)).toEqual({
      source: SMARTRECRUITERS_SOURCE_NAME,
      sourceJobId: `${COMPANY}:${detail.id}`,
      company: { name: detail.company.name },
      title: detail.name,
      url: detail.applyUrl,
      location: "São Paulo, Brazil",
      remotePolicy: "remote",
      description: "Build APIs. Node.js Remote.",
      technologies: [],
      countries: ["Brazil"],
      postedAt: new Date(detail.releasedDate),
    })
  })

  it("falls back to the posting page without an apply URL", () => {
    expect(normalizeSmartRecruitersJob({ ...detail, applyUrl: undefined })?.url).toBe(
      detail.postingUrl,
    )
  })

  it.each([
    { remote: false, hybrid: false },
    { remote: true, hybrid: true },
    { remote: false, hybrid: true },
  ])("skips a posting with remote $remote and hybrid $hybrid", (flags) => {
    expect(
      normalizeSmartRecruitersJob({ ...detail, location: { ...detail.location, ...flags } }),
    ).toBeNull()
  })

  it("skips inactive postings and unsafe URLs", () => {
    expect(normalizeSmartRecruitersJob({ ...detail, active: false })).toBeNull()
    expect(normalizeSmartRecruitersJob({ ...detail, applyUrl: "javascript:alert(1)" })).toBeNull()
  })
})

describe("createSmartRecruitersAdapter", () => {
  it("reads every page of a company", async () => {
    const fetchImpl = serve([posting("1"), posting("2"), posting("3")], 2)

    const result = await fetchJobs(fetchImpl)

    expect(result.complete).toBe(true)
    expect(result.jobs.map((job) => job.sourceJobId)).toEqual(
      ["1", "2", "3"].map((id) => `${COMPANY}:${id}`),
    )
    expect(fetchImpl).toHaveBeenCalledWith(
      `${SMARTRECRUITERS_API_BASE_URL}/${COMPANY}/postings?limit=${SMARTRECRUITERS_PAGE_SIZE}&offset=2`,
      expect.anything(),
    )
  })

  it("fetches details only for recent remote postings", async () => {
    const fetchImpl = serve([
      posting("1"),
      posting("2", { location: { ...detail.location, remote: false } }),
      posting("3", { location: { ...detail.location, hybrid: true } }),
      posting("4", { releasedDate: "2026-10-01T00:00:00.000Z" }),
    ])

    const result = await fetchJobs(fetchImpl)

    expect(detailIds(fetchImpl)).toEqual(["1"])
    expect(result.jobs).toHaveLength(1)
  })

  it("treats a company without postings as a complete empty snapshot", async () => {
    expect(await fetchJobs(serve([]))).toEqual({ jobs: [], complete: true })
  })

  it("keeps the other companies and marks the snapshot partial when one fails", async () => {
    const result = await fetchJobs(serve([posting("1")]), [BROKEN_COMPANY, COMPANY])

    expect(result.jobs).toHaveLength(1)
    expect(result.complete).toBe(false)
    expect(result.failedBoards).toEqual([
      expect.objectContaining({ board: BROKEN_COMPANY, status: 404 }),
    ])
  })

  it("fails the company when the list ends before its advertised total", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL) =>
      jsonResponse({ totalFound: 5, content: [] }),
    )

    expect((await fetchJobs(fetchImpl)).complete).toBe(false)
  })
})
