import { readFileSync } from "node:fs"

import { asFetch } from "@/test/http"

import {
  WEWORKREMOTELY_FEEDS,
  WEWORKREMOTELY_SOURCE_NAME,
  WEWORKREMOTELY_WORLDWIDE_COUNTRIES,
} from "./constants"
import { parseWeWorkRemotelyFeed } from "./parse-weworkremotely-feed"
import { createWeWorkRemotelyAdapter } from "./weworkremotely-adapter"

const fixture = (name: string): string =>
  readFileSync(new URL(`./fixtures/${name}.rss`, import.meta.url), "utf8")

const backEnd = fixture("back-end")
const devops = fixture("devops")
const [failingFeed, devopsFeed] = WEWORKREMOTELY_FEEDS
const jobUrl = (slug: string): string => `https://weworkremotely.com/remote-jobs/${slug}`

const item = (fields: string): string =>
  `<rss><channel><item><title>Contoso: Engineer</title><guid>${jobUrl("x")}</guid>${fields}</item></channel></rss>`

describe("parseWeWorkRemotelyFeed", () => {
  it("normalizes a job, taking the country over an Anywhere region", () => {
    const [job] = parseWeWorkRemotelyFeed(backEnd)

    expect(job).toEqual({
      source: WEWORKREMOTELY_SOURCE_NAME,
      sourceJobId: jobUrl("northwind-senior-software-engineer"),
      company: { name: "Northwind" },
      title: "Senior Software Engineer",
      url: jobUrl("northwind-senior-software-engineer"),
      location: "United States of America",
      remotePolicy: "remote",
      description: "Build APIs in Kotlin & Java.",
      technologies: [],
      countries: ["United States of America"],
      postedAt: new Date("2026-12-16T18:35:56Z"),
    })
  })

  it.each([
    ["🇨🇦 Canada and 🇺🇸 United States of America", ["Canada", "United States of America"]],
    [
      "🇧🇦 Bosnia and Herzegovina, 🇰🇷 Korea (Republic of), and 🇵🇱 Poland",
      ["Bosnia and Herzegovina", "Korea", "Poland"],
    ],
  ])("splits the country list %s", (country, countries) => {
    const [job] = parseWeWorkRemotelyFeed(item(`<country>${country}</country>`))

    expect(job?.countries).toEqual(countries)
  })

  it.each([
    ["USA Only", "USA"],
    ["UK Only", "UK"],
    ["Latin America Only", "Latin America"],
    ["EMEA Only", "EMEA"],
  ])("restricts a %s region", (region, country) => {
    const [job] = parseWeWorkRemotelyFeed(item(`<region>${region}</region>`))

    expect(job).toMatchObject({ location: country, countries: [country] })
  })

  it("marks an Anywhere job without a country as worldwide", () => {
    const [job] = parseWeWorkRemotelyFeed(item("<region>Anywhere in the World</region>"))

    expect(job).toMatchObject({ location: "Remote", countries: WEWORKREMOTELY_WORLDWIDE_COUNTRIES })
  })

  it("leaves absent optional fields empty, without claiming worldwide", () => {
    const [job] = parseWeWorkRemotelyFeed(item(""))

    expect(job).toMatchObject({ location: "Remote", countries: [] })
    expect(job?.description).toBeUndefined()
    expect(job?.postedAt).toBeUndefined()
  })

  it("drops items without a company, a guid or a secure link", () => {
    expect(parseWeWorkRemotelyFeed(devops).map((job) => job.company.name)).toEqual([
      "Fabrikam",
      "Contoso",
    ])
  })

  it("rejects a page that is not an RSS feed", () => {
    expect(() => parseWeWorkRemotelyFeed("<html></html>")).toThrow(/shape/)
  })
})

describe("createWeWorkRemotelyAdapter", () => {
  const feedName = (input: RequestInfo | URL): string => String(input)

  it("reads every feed, lists a repeated job once and never claims completeness", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL) =>
        new Response(feedName(input).includes(devopsFeed) ? devops : backEnd),
    )
    const adapter = createWeWorkRemotelyAdapter({ fetch: asFetch(fetchMock) })

    const result = await adapter.fetchJobs()

    expect(adapter.name).toBe(WEWORKREMOTELY_SOURCE_NAME)
    expect(fetchMock).toHaveBeenCalledTimes(WEWORKREMOTELY_FEEDS.length)
    expect(result.complete).toBe(false)
    expect(result).not.toHaveProperty("failedBoards")
    expect(result.jobs.map((job) => job.company.name)).toEqual(["Northwind", "Fabrikam", "Contoso"])
  })

  it("keeps the other feeds when one fails", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      feedName(input).includes(failingFeed)
        ? new Response("", { status: 404 })
        : new Response(backEnd),
    )
    const adapter = createWeWorkRemotelyAdapter({ fetch: asFetch(fetchMock) })

    const result = await adapter.fetchJobs()

    expect(result.jobs).toHaveLength(2)
    expect(result.failedBoards).toEqual([
      expect.objectContaining({ board: failingFeed, status: 404 }),
    ])
    logError.mockRestore()
  })
})
