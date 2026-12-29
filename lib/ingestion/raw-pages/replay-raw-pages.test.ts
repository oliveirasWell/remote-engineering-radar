import page1 from "@/lib/sources/greenhouse/fixtures/jobs-page-1.json"
import { GREENHOUSE_SOURCE_NAME } from "@/lib/sources/greenhouse/constants"
import searchPage from "@/lib/sources/himalayas/fixtures/search-page.json"
import {
  HIMALAYAS_API_BASE_URL,
  HIMALAYAS_SEARCH_API_URL,
  HIMALAYAS_SOURCE_NAME,
} from "@/lib/sources/himalayas/constants"
import { REALWORKFROMANYWHERE_SOURCE_NAME } from "@/lib/sources/realworkfromanywhere/constants"
import smartRecruitersDetail from "@/lib/sources/smartrecruiters/fixtures/posting-detail.json"
import { SMARTRECRUITERS_SOURCE_NAME } from "@/lib/sources/smartrecruiters/constants"
import { WEWORKREMOTELY_SOURCE_NAME } from "@/lib/sources/weworkremotely/constants"
import { YCOMBINATOR_SOURCE_NAME } from "@/lib/sources/ycombinator/constants"
import {
  REPLAY_MISSING_BOARD,
  REPLAY_UNEXPECTED_SHAPE,
  replayHttpError,
  replayRawPages,
  replayUnsupportedSource,
} from "./replay-raw-pages"

const PAGE_URL = "https://boards-api.greenhouse.io/v1/boards/acme/jobs"
const BOARD = "acme"
const UNKNOWN_SOURCE = "not-a-source"
const EMPTY_YC_HTML = '<div data-page="{&quot;props&quot;:{&quot;jobPostings&quot;:[]}}"></div>'

describe("replayRawPages", () => {
  it("normalizes a greenhouse page through the current normalizer", () => {
    const result = replayRawPages([
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
    ])

    expect(result.failures).toEqual([])
    expect(result.jobs.map((job) => job.sourceJobId)).toEqual(["4001", "4002"])
    expect(result.jobs[0]?.source).toBe(GREENHOUSE_SOURCE_NAME)
  })

  it("reports a missing board, an HTTP error, a bad shape, and an unknown source", () => {
    const result = replayRawPages([
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: null,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: `${PAGE_URL}?failed`,
        httpStatus: 500,
        body: page1,
      },
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: `${PAGE_URL}?shape`,
        httpStatus: 200,
        body: { unexpected: true },
      },
      {
        source: UNKNOWN_SOURCE,
        board: null,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
    ])

    expect(result.jobs).toEqual([])
    expect(result.failures.map((failure) => failure.error)).toEqual([
      REPLAY_MISSING_BOARD,
      replayHttpError(500),
      REPLAY_UNEXPECTED_SHAPE,
      replayUnsupportedSource(UNKNOWN_SOURCE),
    ])
  })

  it.each([
    { url: `${HIMALAYAS_API_BASE_URL}?limit=20`, kept: searchPage.jobs },
    {
      url: `${HIMALAYAS_SEARCH_API_URL}?q=ai&page=1`,
      kept: searchPage.jobs.slice(0, 2),
    },
  ])("replays $url with the filter its ingest applied", ({ url, kept }) => {
    const { jobs, failures } = replayRawPages([
      {
        source: HIMALAYAS_SOURCE_NAME,
        board: null,
        url,
        httpStatus: 200,
        body: searchPage,
      },
    ])

    expect(failures).toEqual([])
    expect(jobs.map((job) => job.sourceJobId)).toEqual(kept.map((job) => job.guid))
  })

  it("replays SmartRecruiters details and passes over its list pages", () => {
    const page = (body: unknown) => ({
      source: SMARTRECRUITERS_SOURCE_NAME,
      board: smartRecruitersDetail.company.identifier,
      url: "https://api.smartrecruiters.com/v1/companies/Acme/postings",
      httpStatus: 200,
      body,
    })

    const result = replayRawPages([
      page({ totalFound: 1, content: [smartRecruitersDetail] }),
      page(smartRecruitersDetail),
    ])

    expect(result.failures).toEqual([])
    expect(result.jobs).toHaveLength(1)
  })

  it("replays a Real Work From Anywhere feed stored as text", () => {
    const text = `<rss><item><title><![CDATA[Engineer at Contoso]]></title><guid>https://www.realworkfromanywhere.com/jobs/x</guid></item></rss>`

    const result = replayRawPages([
      {
        source: REALWORKFROMANYWHERE_SOURCE_NAME,
        board: null,
        url: "https://www.realworkfromanywhere.com/remote-backend-jobs/rss.xml",
        httpStatus: 200,
        body: { text },
      },
    ])

    expect(result.failures).toEqual([])
    expect(result.jobs).toHaveLength(1)
  })

  it("replays a We Work Remotely feed stored as text", () => {
    const text = `<rss><item><title>Contoso: Engineer</title><guid>https://weworkremotely.com/remote-jobs/x</guid></item></rss>`

    const result = replayRawPages([
      {
        source: WEWORKREMOTELY_SOURCE_NAME,
        board: null,
        url: "https://weworkremotely.com/categories/remote-programming-jobs.rss",
        httpStatus: 200,
        body: { text },
      },
    ])

    expect(result.failures).toEqual([])
    expect(result.jobs).toHaveLength(1)
  })

  it("replays a Y Combinator HTML page stored as text", () => {
    const result = replayRawPages([
      {
        source: YCOMBINATOR_SOURCE_NAME,
        board: null,
        url: "https://www.ycombinator.com/jobs",
        httpStatus: 200,
        body: { text: EMPTY_YC_HTML },
      },
    ])

    expect(result.failures).toEqual([])
    expect(result.jobs).toEqual([])
  })
})
