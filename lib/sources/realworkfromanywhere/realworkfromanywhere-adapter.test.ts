import { readFileSync } from "node:fs"

import { asFetch } from "@/test/http"

import { REALWORKFROMANYWHERE_FEEDS, REALWORKFROMANYWHERE_SOURCE_NAME } from "./constants"
import { parseRealWorkFromAnywhereFeed } from "./parse-realworkfromanywhere-feed"
import { createRealWorkFromAnywhereAdapter } from "./realworkfromanywhere-adapter"

const fixture = (name: string): string =>
  readFileSync(new URL(`./fixtures/${name}.rss`, import.meta.url), "utf8")

const backend = fixture("backend")
const softwareDeveloper = fixture("software-developer")
const emptyFeed = "<rss><channel></channel></rss>"
const [softwareFeed, backendFeed] = REALWORKFROMANYWHERE_FEEDS
const jobUrl = (slug: string): string => `https://www.realworkfromanywhere.com/jobs/${slug}`

const item = (heading: string, url = jobUrl("x")): string =>
  `<rss><channel><item><title><![CDATA[${heading}]]></title><guid>${url}</guid></item></channel></rss>`

describe("parseRealWorkFromAnywhereFeed", () => {
  it("normalizes a job despite the bare ampersands in its enclosure", () => {
    expect(backend).toContain("&type=FAVICON")

    const [job] = parseRealWorkFromAnywhereFeed(backend)

    expect(job).toEqual({
      source: REALWORKFROMANYWHERE_SOURCE_NAME,
      sourceJobId: jobUrl("northwind-backend"),
      company: { name: "Northwind" },
      title: "Senior Backend Engineer",
      url: jobUrl("northwind-backend"),
      location: "Remote",
      remotePolicy: "remote",
      description: "Build APIs in Kotlin & Java.",
      technologies: [],
      countries: [],
      postedAt: new Date("2026-12-18T17:19:00Z"),
    })
  })

  it("splits the company at the last 'at'", () => {
    const [, job] = parseRealWorkFromAnywhereFeed(backend)

    expect(job).toMatchObject({
      title: "Engineer at Scale, Data at Rest",
      company: { name: "Fabrikam" },
    })
  })

  it("leaves absent optional fields empty", () => {
    const [job] = parseRealWorkFromAnywhereFeed(item("Engineer at Contoso"))

    expect(job?.description).toBeUndefined()
    expect(job?.postedAt).toBeUndefined()
  })

  it.each([
    ["a heading without a company", item("Engineer")],
    ["a heading without a title", item(" at Contoso")],
    ["an insecure link", item("Engineer at Contoso", "http://example.com/job")],
    ["no guid", item("Engineer at Contoso", "")],
  ])("drops an item with %s", (_case, xml) => {
    expect(parseRealWorkFromAnywhereFeed(xml)).toEqual([])
  })

  it("accepts an empty feed and rejects a page that is not one", () => {
    expect(parseRealWorkFromAnywhereFeed(emptyFeed)).toEqual([])
    expect(() => parseRealWorkFromAnywhereFeed("<html></html>")).toThrow(/shape/)
  })
})

describe("createRealWorkFromAnywhereAdapter", () => {
  const respond = (input: RequestInfo | URL): Response => {
    const url = String(input)
    if (url === softwareFeed) {
      return new Response(softwareDeveloper)
    }
    return new Response(url === backendFeed ? backend : emptyFeed)
  }

  it("reads every feed, lists a repeated job once and never claims completeness", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => respond(input))
    const adapter = createRealWorkFromAnywhereAdapter({ fetch: asFetch(fetchMock) })

    const result = await adapter.fetchJobs()

    expect(adapter.name).toBe(REALWORKFROMANYWHERE_SOURCE_NAME)
    expect(fetchMock).toHaveBeenCalledTimes(REALWORKFROMANYWHERE_FEEDS.length)
    expect(result.complete).toBe(false)
    expect(result).not.toHaveProperty("failedBoards")
    expect(result.jobs.map((job) => job.company.name)).toEqual(["Northwind", "Contoso", "Fabrikam"])
  })

  it("keeps the other feeds when one fails", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input) === softwareFeed ? new Response("", { status: 404 }) : respond(input),
    )
    const adapter = createRealWorkFromAnywhereAdapter({ fetch: asFetch(fetchMock) })

    const result = await adapter.fetchJobs()

    expect(result.jobs).toHaveLength(2)
    expect(result.failedBoards).toEqual([
      expect.objectContaining({ board: softwareFeed, status: 404 }),
    ])
    logError.mockRestore()
  })

  it("fails when every feed fails", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchMock = vi.fn(async () => new Response("", { status: 404 }))
    const adapter = createRealWorkFromAnywhereAdapter({ fetch: asFetch(fetchMock) })

    await expect(adapter.fetchJobs()).rejects.toThrow(/every feed/)
    logError.mockRestore()
  })
})
