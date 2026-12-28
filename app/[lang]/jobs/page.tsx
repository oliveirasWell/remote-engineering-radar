import type { Metadata } from "next"
import { cache, Suspense } from "react"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import {
  getJobsPageData,
  searchJobsPageData,
  type JobFilters,
} from "@/lib/report/get-jobs-page-data"
import { getHubStats } from "@/lib/report/get-hub-stats"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { singleIndexableFilter } from "@/lib/seo/indexable-filter/indexable-filter"
import { searchMetadata } from "@/lib/seo/search-metadata/search-metadata"
import { parseJobFilters, type JobsSearchParams } from "./parse-job-filters"
import { HubBanner } from "./hub-banner"
import { JobsHeading, JobsReport } from "./jobs-presentation"

type JobsPageProps = {
  searchParams: Promise<JobsSearchParams>
}

// Request memoization keys on one primitive, outside the persistent reader.
// Spreading over an empty parse restores the unset keys that JSON drops.
const readJobs = cache((key: string) => {
  const filters: JobFilters = { ...parseJobFilters({}), ...JSON.parse(key) }
  return (filters.q ? searchJobsPageData : getJobsPageData)(filters)
})

const readResults = async (params: JobsSearchParams) => {
  const filters = parseJobFilters(params)
  if (!reportDatabaseConfigured()) {
    return { filters, data: { jobs: [], total: 0 } }
  }
  const data = await readJobs(JSON.stringify(filters))
  return { filters, data }
}

export const generateMetadata = async ({
  searchParams,
  params,
}: JobsPageProps & {
  params: Promise<{ lang: string }>
}): Promise<Metadata> => {
  const { filters } = await readResults(await searchParams)
  return searchMetadata(
    "jobs",
    "/jobs",
    { ...filters, limit: undefined },
    await routeLocale(params),
  )
}

const JobsResults = async ({ searchParams }: JobsPageProps) => {
  const { filters, data } = await readResults(await searchParams)
  const hub = singleIndexableFilter({ ...filters, limit: undefined })
  const stats = hub && reportDatabaseConfigured() ? await getHubStats(hub) : undefined
  return (
    <>
      {hub && stats?.total ? <HubBanner filter={hub} stats={stats} /> : null}
      <JobsReport data={data} filters={filters} />
    </>
  )
}

const JobsPage = ({ searchParams }: JobsPageProps) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-6 py-16">
    <JobsHeading />
    <Suspense fallback={<ReportLoading report="jobs" />}>
      <JobsResults searchParams={searchParams} />
    </Suspense>
  </main>
)

export default JobsPage
