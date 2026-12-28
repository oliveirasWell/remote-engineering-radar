import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import type { IndexableFilter } from "@/lib/seo/indexable-filter/indexable-filter"
import { companyFacets, topCompanies } from "./company-facets"
import { REPORT_CACHE_LIFE } from "./constants"
import { logReportError } from "./log-report-error"
import type { HubStats } from "./types"

/** Aggregates over every job a single-filter hub lists, not only its first page. */
export const getHubStats = async (filter: IndexableFilter): Promise<HubStats> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const jobs = await createJobsRepository(db).listActiveFacets({
      ...filter,
      maxAgeMs: JOB_MAX_AGE_MS,
    })
    const companies = await createCompaniesRepository(db).listByIds([
      ...new Set(jobs.map((job) => job.companyId)),
    ])
    const byId = new Map(companies.map((company) => [company.id, company]))
    const employers = jobs.map((job) => byId.get(job.companyId)!)

    return {
      total: jobs.length,
      companies: topCompanies(employers),
      ...companyFacets(jobs),
    }
  } catch (error) {
    logReportError("hub-stats", error)
    throw error
  }
}
