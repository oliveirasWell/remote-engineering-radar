// @vitest-environment jsdom

import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { getCompanyProfileData } from "@/lib/report/get-company-profile-data"
import { getJobDetailData } from "@/lib/report/get-jobs-page-data"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import * as company from "./companies/[slug]/page"
import * as job from "./jobs/[id]/page"
import * as report from "./reports/[week]/page"

vi.mock("@/lib/report/get-company-profile-data", () => ({ getCompanyProfileData: vi.fn() }))
vi.mock("@/lib/report/get-jobs-page-data", () => ({ getJobDetailData: vi.fn() }))
vi.mock("@/lib/report/get-weekly-reports", () => ({ getWeeklyReports: vi.fn() }))

const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }
const LANG = "en"

afterEach(() => {
  vi.unstubAllEnvs()
})

it.each([
  [
    "job",
    job.ensureStatic,
    () =>
      job.generateMetadata({
        params: Promise.resolve({ lang: LANG, ...job.generateStaticParams()[0] }),
      }),
  ],
  [
    "company",
    company.ensureStatic,
    () =>
      company.generateMetadata({
        params: Promise.resolve({ lang: LANG, ...company.generateStaticParams()[0] }),
      }),
  ],
  [
    "weekly report",
    report.ensureStatic,
    () =>
      report.generateMetadata({
        params: Promise.resolve({ lang: LANG, ...report.generateStaticParams()[0] }),
      }),
  ],
])(
  "renders %s pages statically on demand and prerenders a 404 without a database",
  async (_name, ensureStatic, readPlaceholder) => {
    vi.stubEnv(DATABASE_URL_ENV, "")

    expect(ensureStatic).toBe("navigation")
    await expect(readPlaceholder()).rejects.toMatchObject(NOT_FOUND)
    expect(getJobDetailData).not.toHaveBeenCalled()
    expect(getCompanyProfileData).not.toHaveBeenCalled()
    expect(getWeeklyReports).not.toHaveBeenCalled()
  },
)
