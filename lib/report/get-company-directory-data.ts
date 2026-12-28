import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { companyFacets } from "./company-facets"
import { REPORT_CACHE_LIFE } from "./constants"
import { logReportError } from "./log-report-error"
import type { CompanyDirectoryItem } from "./types"

/** Every company with a listed job, newest opening first. */
export const getCompanyDirectoryData = async (): Promise<CompanyDirectoryItem[]> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const window = { maxJobAgeMs: JOB_MAX_AGE_MS, now: new Date() }
    // ponytail: unpaginated; paginate when the page or the sitemap gets too heavy.
    // A score of zero still has open jobs, so no hiring-score floor.
    const companies = await createCompaniesRepository(db).listByHiringScore({
      ...window,
      minimumHiringScore: -1,
    })
    const jobs = await createJobsRepository(db).listFacetsByCompanyIds(
      companies.map((company) => company.id),
      { maxAgeMs: JOB_MAX_AGE_MS, now: window.now },
    )
    const jobsByCompany = Map.groupBy(jobs, (job) => job.companyId)

    return companies.map(({ id, name, slug, kind }) => {
      const companyJobs = jobsByCompany.get(id) ?? []
      return {
        id,
        name,
        slug,
        kind,
        openJobs: companyJobs.length,
        ...companyFacets(companyJobs),
      }
    })
  } catch (error) {
    logReportError("company-directory", error)
    throw error
  }
}
