import { cacheLife } from "next/cache"
import { JOB_SENIORITY_LEVELS } from "@/lib/classification/constants"
import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { TRACK_ROLE_FOCUS } from "@/lib/db/repositories/focus-filter"
import { AGGREGATOR_SOURCES, createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_FOCUS_FILTER_OPTIONS, JOB_RETENTION_MS } from "@/lib/jobs/constants"
import { companyFacets, topCompanies } from "./company-facets"
import { REPORT_CACHE_LIFE } from "./constants"
import { isoWeek } from "./iso-week"
import { logReportError } from "./log-report-error"
import type { WeeklyReport } from "./types"

type ReportJob = Awaited<
  ReturnType<ReturnType<typeof createJobsRepository>["listRemoteSince"]>
>[number]

const AGGREGATORS: ReadonlySet<string> = new Set(AGGREGATOR_SOURCES)

const titleKey = ({ companyId, title }: ReportJob): string =>
  `${companyId} ${title
    .toLowerCase()
    .replaceAll(/[^a-z0-9+#.]+/g, " ")
    .trim()}`

/** Ingest retires an aggregator's copy of a job another source lists; count it once. */
const withoutRetiredTwins = (jobs: ReportJob[]): ReportJob[] => {
  const original = new Set(jobs.filter((job) => !AGGREGATORS.has(job.source)).map(titleKey))
  return jobs.filter(
    (job) => job.isActive || !AGGREGATORS.has(job.source) || !original.has(titleKey(job)),
  )
}

const effectiveDate = (job: ReportJob): Date => job.postedAt ?? job.firstSeenAt

const breakdown = <T extends string>(slugs: readonly T[], matches: (slug: T) => number) =>
  slugs.map((slug) => ({ slug, count: matches(slug) })).filter(({ count }) => count > 0)

/**
 * Newest week first. Ingest deletes closed jobs past retention, so only weeks
 * that start inside that window still have all their jobs.
 */
export const getWeeklyReports = async (): Promise<WeeklyReport[]> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const now = new Date()
    const retained = new Date(now.getTime() - JOB_RETENTION_MS)
    const jobs = withoutRetiredTwins(
      await createJobsRepository(db).listRemoteSince(retained),
    ).filter((job) => {
      const date = effectiveDate(job)
      return date <= now && isoWeek(date).start >= retained
    })
    const companies = await createCompaniesRepository(db).listByIds([
      ...new Set(jobs.map((job) => job.companyId)),
    ])
    const byId = new Map(companies.map((company) => [company.id, company]))
    const currentWeek = isoWeek(now).week

    return [...Map.groupBy(jobs, (job) => isoWeek(effectiveDate(job)).week)]
      .sort(([left], [right]) => right.localeCompare(left))
      .map(([week, weekJobs]) => ({
        week,
        start: isoWeek(effectiveDate(weekJobs[0])).start,
        inProgress: week === currentWeek,
        total: weekJobs.length,
        companyCount: new Set(weekJobs.map((job) => job.companyId)).size,
        companies: topCompanies(weekJobs.map((job) => byId.get(job.companyId)!)),
        ...companyFacets(weekJobs),
        focus: breakdown(
          JOB_FOCUS_FILTER_OPTIONS.map(({ slug }) => slug),
          (slug) => weekJobs.filter((job) => job.roleFocus.includes(TRACK_ROLE_FOCUS[slug])).length,
        ),
        seniority: breakdown(
          JOB_SENIORITY_LEVELS,
          (level) => weekJobs.filter((job) => job.seniority === level).length,
        ),
      }))
  } catch (error) {
    logReportError("weekly-reports", error)
    throw error
  }
}
