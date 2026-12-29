import { cacheLife } from "next/cache"
import { LISTED_ROLE_FOCUS_VALUES } from "@/lib/classification/lanes/lane-strategies"
import { getDb } from "@/lib/db/client"
import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { JOB_ORDER_BY } from "@/lib/db/repositories/constants"
import { REPORT_CACHE_LIFE } from "@/lib/report/constants"
import { TEST_JOB_ID, TEST_REPORT_ERROR_MESSAGE } from "@/lib/report/test-fixtures"
import {
  JOB_COUNTRY_FILTER_OPTIONS,
  JOB_MAX_AGE_MS,
  REMOTE_POLICY_REMOTE,
} from "@/lib/jobs/constants"
import {
  CONTACT_PATH,
  DEFAULT_SITE_ORIGIN,
  GUIDE_PATH,
  MIN_INDEXABLE_JOBS,
  PRIVACY_PATH,
  SITEMAP_MAX_JOBS,
  TERMS_PATH,
} from "@/lib/seo/constants"
import { filterJobCount } from "@/lib/seo/filter-job-count"
import { getCompanyDirectoryData } from "@/lib/report/get-company-directory-data"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import sitemap from "./sitemap"

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }))
vi.mock("@/lib/db/client", () => ({ getDb: vi.fn() }))
vi.mock("@/lib/seo/filter-job-count", () => ({
  filterJobCount: vi.fn(async () => 0),
}))

vi.mock("@/lib/report/get-company-directory-data", () => ({
  getCompanyDirectoryData: vi.fn(async () => []),
}))

vi.mock("@/lib/report/get-weekly-reports", () => ({
  getWeeklyReports: vi.fn(async () => []),
}))

const NOW = new Date("2026-09-09T12:00:00Z")
const LANGUAGE_COUNT = 2
const COMPANY_SLUG = "acme-robotics"
const WEEK = "2026-W37"
const PORTUGUESE_PREFIX = "/pt-BR"

const entriesFor = (path: string) => {
  const english = new URL(path, DEFAULT_SITE_ORIGIN).href
  const portuguese = new URL(
    path === "/" ? PORTUGUESE_PREFIX : `${PORTUGUESE_PREFIX}${path}`,
    DEFAULT_SITE_ORIGIN,
  ).href
  const alternates = { languages: { en: english, "pt-BR": portuguese } }
  return [
    { url: english, alternates },
    { url: portuguese, alternates },
  ]
}
const JOBS = Array.from({ length: 105 }, (_, index) => ({
  id: TEST_JOB_ID.replace("abcdef12", index.toString(16).padStart(8, "0")),
}))

describe("sitemap", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    vi.mocked(cacheLife).mockClear()
    vi.mocked(getDb).mockReset()
    vi.stubEnv("SITE_URL", "")
    vi.stubEnv(DATABASE_URL_ENV, "postgres://localhost/radar")
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it("is cached with the report lifetime, lists more than 100 eligible jobs, and selects only IDs without fabricated lastmod", async () => {
    const findMany = vi.fn(async () => JOBS)
    vi.mocked(getCompanyDirectoryData).mockResolvedValueOnce([{ slug: COMPANY_SLUG }] as Awaited<
      ReturnType<typeof getCompanyDirectoryData>
    >)
    vi.mocked(getWeeklyReports).mockResolvedValueOnce([{ week: WEEK }] as Awaited<
      ReturnType<typeof getWeeklyReports>
    >)
    vi.mocked(getDb).mockReturnValue({
      job: { findMany },
    } as unknown as ReturnType<typeof getDb>)

    await expect(sitemap()).resolves.toStrictEqual(
      [
        "/",
        "/jobs",
        "/about",
        GUIDE_PATH,
        PRIVACY_PATH,
        TERMS_PATH,
        CONTACT_PATH,
        "/companies",
        `/companies/${COMPANY_SLUG}`,
        "/reports",
        `/reports/${WEEK}`,
        ...JOBS.map(({ id }) => `/jobs/${id}`),
      ].flatMap(entriesFor),
    )
    expect(cacheLife).toHaveBeenCalledWith(REPORT_CACHE_LIFE)
    const cutoff = new Date(NOW.getTime() - JOB_MAX_AGE_MS)
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        isActive: true,
        remotePolicy: REMOTE_POLICY_REMOTE,
        AND: [
          {
            OR: [{ postedAt: { gte: cutoff } }, { postedAt: null, firstSeenAt: { gte: cutoff } }],
          },
          {
            OR: LISTED_ROLE_FOCUS_VALUES.map((lane) => ({
              roleFocus: { array_contains: [lane] },
            })),
          },
        ],
      },
      select: { id: true },
      orderBy: JOB_ORDER_BY.newest,
      take: SITEMAP_MAX_JOBS,
    })
  })

  it("prerenders only the static pages when no database is configured", async () => {
    vi.stubEnv(DATABASE_URL_ENV, "")
    await expect(sitemap()).resolves.toHaveLength(9 * LANGUAGE_COUNT)
    expect(getDb).not.toHaveBeenCalled()
  })

  it("propagates DB acquisition and query failures instead of publishing an empty success", async () => {
    const error = new Error(TEST_REPORT_ERROR_MESSAGE)
    vi.mocked(getDb).mockImplementationOnce(() => {
      throw error
    })
    await expect(sitemap()).rejects.toBe(error)
    const findMany = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce(JOBS)
    vi.mocked(getDb).mockReturnValue({
      job: { findMany },
    } as unknown as ReturnType<typeof getDb>)
    await expect(sitemap()).rejects.toBe(error)
    await expect(sitemap()).resolves.toHaveLength((JOBS.length + 9) * LANGUAGE_COUNT)
  })

  it("lists the companies and jobs views of every filter with enough jobs", async () => {
    const [brazil] = JOB_COUNTRY_FILTER_OPTIONS
    vi.mocked(getDb).mockReturnValue({
      job: { findMany: vi.fn(async () => []) },
    } as unknown as ReturnType<typeof getDb>)
    vi.mocked(filterJobCount).mockImplementation(async ({ country, seniority }) =>
      country === brazil.slug || seniority === "senior"
        ? MIN_INDEXABLE_JOBS
        : MIN_INDEXABLE_JOBS - 1,
    )

    const urls = (await sitemap()).map(({ url }) => url)

    expect(urls).toStrictEqual(
      [
        "/",
        "/pt-BR",
        "/jobs",
        "/pt-BR/jobs",
        "/about",
        "/pt-BR/about",
        GUIDE_PATH,
        `/pt-BR${GUIDE_PATH}`,
        PRIVACY_PATH,
        `/pt-BR${PRIVACY_PATH}`,
        TERMS_PATH,
        `/pt-BR${TERMS_PATH}`,
        CONTACT_PATH,
        `/pt-BR${CONTACT_PATH}`,
        "/companies",
        "/pt-BR/companies",
        "/reports",
        "/pt-BR/reports",
        `/?country=${brazil.slug}`,
        `/pt-BR?country=${brazil.slug}`,
        `/jobs?country=${brazil.slug}`,
        `/pt-BR/jobs?country=${brazil.slug}`,
        "/jobs?seniority=senior",
        "/pt-BR/jobs?seniority=senior",
      ].map((path) => new URL(path, DEFAULT_SITE_ORIGIN).href),
    )
  })
})
