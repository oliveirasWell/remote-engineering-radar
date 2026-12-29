import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createHiringSignalsRepository } from "@/lib/db/repositories/hiring-signals-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { companyFacets } from "./company-facets"
import { REPORT_CACHE_LIFE } from "./constants"
import { logReportError } from "./log-report-error"
import type { CompanyProfile } from "./types"

export const getCompanyProfileData = async (slug: string): Promise<CompanyProfile | null> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const company = await createCompaniesRepository(db).findBySlug(slug)
    if (!company) {
      return null
    }

    const [jobs, signals] = await Promise.all([
      createJobsRepository(db).listCardsByCompanyIds([company.id], {
        maxAgeMs: JOB_MAX_AGE_MS,
        now: new Date(),
      }),
      createHiringSignalsRepository(db).listByCompanyId(company.id),
    ])
    if (jobs.length === 0) {
      return null
    }

    return {
      company,
      signalDescriptions: signals.map((signal) => signal.description),
      ...companyFacets(jobs),
      jobs: jobs.map((job) => ({ ...job, companyName: company.name })),
    }
  } catch (error) {
    logReportError("company-profile", error)
    throw error
  }
}
