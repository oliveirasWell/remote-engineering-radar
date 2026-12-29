import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { HOME_NEWEST_JOBS_LIMIT } from "./constants"
import { getJobsPageData } from "./get-jobs-page-data"
import { getNewestJobs } from "./get-newest-jobs"

vi.mock("./get-jobs-page-data", () => ({ getJobsPageData: vi.fn() }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it("reads a short page of the jobs list under the given filters", async () => {
  vi.stubEnv(DATABASE_URL_ENV, "postgres://test")

  await getNewestJobs({ country: "brazil", focus: "ai" })

  expect(getJobsPageData).toHaveBeenCalledExactlyOnceWith({
    country: "brazil",
    focus: "ai",
    limit: HOME_NEWEST_JOBS_LIMIT,
  })
})

it("is empty without a database", async () => {
  vi.stubEnv(DATABASE_URL_ENV, "")

  await expect(getNewestJobs({})).resolves.toStrictEqual({ jobs: [], total: 0 })
  expect(getJobsPageData).not.toHaveBeenCalled()
})
