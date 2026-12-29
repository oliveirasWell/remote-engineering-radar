import type { JobCountrySlug, JobFocusSlug } from "@/lib/jobs/constants"
import { HOME_NEWEST_JOBS_LIMIT } from "./constants"
import { getJobsPageData, type JobsPageData } from "./get-jobs-page-data"
import { reportDatabaseConfigured } from "./report-database-configured"

export const getNewestJobs = async ({
  country,
  focus,
}: {
  country?: JobCountrySlug
  focus?: JobFocusSlug
}): Promise<JobsPageData> =>
  reportDatabaseConfigured()
    ? getJobsPageData({ country, focus, limit: HOME_NEWEST_JOBS_LIMIT })
    : { jobs: [], total: 0 }
