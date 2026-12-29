import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { companyFacets } from "./company-facets"
import { REPORT_CACHE_LIFE } from "./constants"
import { logReportError } from "./log-report-error"

export const getCompanyDirectoryData = async () => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const now = new Date()
    const companies = await createCompaniesRepository(db).listByHiringScore({
      minimumHiringScore: -1,
      maxJobAgeMs: JOB_MAX_AGE_MS,
      now,
    })
    const jobs = await createJobsRepository(db).listFacetsByCompanyIds(
      companies.map((company) => company.id),
      { maxAgeMs: JOB_MAX_AGE_MS, now },
    )
    const jobsByCompany = Map.groupBy(jobs, (job) => job.companyId)

    return companies.map(({ id, name, slug, kind }) => {
      const companyJobs = jobsByCompany.get(id) ?? []
      return {
        id,
        name,
        slug,
        kind,
        openEngineeringJobs: companyJobs.length,
        ...companyFacets(companyJobs),
      }
    })
  } catch (error) {
    logReportError("company-directory", error)
    throw error
  }
}
