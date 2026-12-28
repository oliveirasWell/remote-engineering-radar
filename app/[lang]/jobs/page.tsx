import type { Metadata } from "next"
import { cache, Suspense } from "react"
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup/NewsletterSignup"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import {
  getJobsPageData,
  searchJobsPageData,
  type JobFilters,
} from "@/lib/report/get-jobs-page-data"
import { newsletterEnabled } from "@/lib/newsletter/newsletter-enabled/newsletter-enabled"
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
  const query = await searchParams
  const locale = await routeLocale(params)
  // The listing is read here too, so a failed read still sets the document status.
  const [, metadata] = await Promise.all([
    readResults(query),
    searchMetadata("jobs", "/jobs", { ...parseJobFilters(query), limit: undefined }, locale),
  ])
  return metadata
}

const JobsResults = async ({ searchParams }: JobsPageProps) => {
  const query = await searchParams
  const hub = singleIndexableFilter({ ...parseJobFilters(query), limit: undefined })
  const [{ filters, data }, stats] = await Promise.all([
    readResults(query),
    hub && reportDatabaseConfigured() ? getHubStats(hub) : undefined,
  ])
  const shownHub = stats?.total ? hub : undefined
  return (
    <>
      {shownHub && stats ? <HubBanner filter={shownHub} stats={stats} /> : null}
      <JobsReport data={data} filters={filters} />
      {shownHub || filters.focus || filters.country ? (
        <NewsletterSignup
          key={`${filters.focus}:${filters.country}`}
          context={shownHub ? "hub" : undefined}
          enabled={newsletterEnabled()}
          focus={filters.focus}
          country={filters.country}
        />
      ) : null}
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
