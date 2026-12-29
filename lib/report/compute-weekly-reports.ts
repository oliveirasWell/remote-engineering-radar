import { JOB_SENIORITY_LEVELS } from "@/lib/classification/constants"
import type { Db } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { TRACK_ROLE_FOCUS } from "@/lib/db/repositories/focus-filter"
import { AGGREGATOR_SOURCES, createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { normalizeJobTitle } from "@/lib/deduplication/normalize"
import { JOB_FOCUS_FILTER_OPTIONS, JOB_RETENTION_MS } from "@/lib/jobs/constants"
import { companyFacets, topCompanies } from "./company-facets"
import { isoWeek } from "./iso-week"
import type { WeeklyReport } from "./types"

type ReportJob = Awaited<
  ReturnType<ReturnType<typeof createJobsRepository>["listRemoteSince"]>
>[number]

const AGGREGATORS: ReadonlySet<string> = new Set(AGGREGATOR_SOURCES)

const titleKey = ({ companyId, title }: ReportJob): string =>
  `${companyId} ${normalizeJobTitle(title)}`

const withoutRetiredTwins = (jobs: ReportJob[]): ReportJob[] => {
  const original = new Set(jobs.filter((job) => !AGGREGATORS.has(job.source)).map(titleKey))
  return jobs.filter(
    (job) => job.isActive || !AGGREGATORS.has(job.source) || !original.has(titleKey(job)),
  )
}

const effectiveDate = (job: ReportJob): Date => job.postedAt ?? job.firstSeenAt

const breakdown = <T extends string>(slugs: readonly T[], matches: (slug: T) => number) =>
  slugs.map((slug) => ({ slug, count: matches(slug) })).filter(({ count }) => count > 0)

export const computeWeeklyReports = async (db: Db, now: Date): Promise<WeeklyReport[]> => {
  const retained = new Date(now.getTime() - JOB_RETENTION_MS)
  const jobs = withoutRetiredTwins(await createJobsRepository(db).listRemoteSince(retained))
    .filter((job) => effectiveDate(job) <= now)
    .map((job) => ({ ...job, ...isoWeek(effectiveDate(job)) }))
    .filter((job) => job.start >= retained)
  const companies = await createCompaniesRepository(db).listByIds([
    ...new Set(jobs.map((job) => job.companyId)),
  ])
  const byId = new Map(companies.map((company) => [company.id, company]))
  const currentWeek = isoWeek(now).week

  return [...Map.groupBy(jobs, (job) => job.week)]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([week, weekJobs]) => ({
      week,
      start: weekJobs[0].start,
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
}
