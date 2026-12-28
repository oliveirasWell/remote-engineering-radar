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

/** Null for an unknown company and for one with no listed job. */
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

    const { name, websiteUrl } = company

    return {
      company: { name, slug: company.slug, websiteUrl },
      signalDescriptions: signals.map((signal) => signal.description),
      ...companyFacets(jobs),
      jobs: jobs.map((job) => ({
        id: job.id,
        title: job.title,
        companyName: name,
        companyId: company.id,
        technologies: job.technologies,
        location: job.location,
        remotePolicy: job.remotePolicy,
        score: job.score,
        postedAt: job.postedAt,
        url: job.url,
        clickCount: job.clickCount,
      })),
    }
  } catch (error) {
    logReportError("company-profile", error)
    throw error
  }
}
