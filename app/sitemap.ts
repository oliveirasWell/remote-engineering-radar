import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { COMPANIES_PATH, companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES } from "@/lib/i18n/messages"
import { getCompanyDirectoryData } from "@/lib/report/get-company-directory-data"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { REPORTS_PATH, reportPath } from "@/lib/report/report-path"
import {
  CONTACT_PATH,
  GUIDE_PATH,
  MIN_INDEXABLE_JOBS,
  PRIVACY_PATH,
  TERMS_PATH,
} from "@/lib/seo/constants"
import { filterJobCount } from "@/lib/seo/filter-job-count"
import { INDEXABLE_FILTERS } from "@/lib/seo/indexable-filter/indexable-filter"
import { sitemapJobs } from "@/lib/seo/sitemap-jobs"
import { siteOrigin } from "@/lib/seo/site-origin/site-origin"

/** Paths of the single-filter views that are indexed. */
const sitemapFilterPaths = async (): Promise<string[]> => {
  const counts = await Promise.all(INDEXABLE_FILTERS.map((filter) => filterJobCount(filter)))
  return INDEXABLE_FILTERS.filter((_filter, index) => counts[index] >= MIN_INDEXABLE_JOBS).flatMap(
    (filter) => {
      const query = new URLSearchParams(Object.entries(filter)).toString()
      // The companies view does not filter by seniority.
      return filter.seniority ? [`/jobs?${query}`] : [`/?${query}`, `/jobs?${query}`]
    },
  )
}

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  // Keep the build DB-free while bounding the runtime query's cache lifetime.
  await connection()
  const jobs = await sitemapJobs()
  const filterPaths = await sitemapFilterPaths()
  const companies = await getCompanyDirectoryData()
  const reports = await getWeeklyReports()
  const origin = siteOrigin()
  // Ingestion updates updatedAt on every sighting, not only content changes.
  // Omit lastModified rather than inventing modification times.
  return [
    "/",
    "/jobs",
    "/about",
    GUIDE_PATH,
    PRIVACY_PATH,
    TERMS_PATH,
    CONTACT_PATH,
    COMPANIES_PATH,
    ...companies.map(({ slug }) => companyPath(slug)),
    REPORTS_PATH,
    ...reports.map(({ week }) => reportPath(week)),
    ...filterPaths,
    ...jobs.map(({ id }) => `/jobs/${id}`),
  ].flatMap((path) => {
    const languages = Object.fromEntries(
      LOCALES.map((locale) => [locale, new URL(localizedPath(locale, path), origin).href]),
    )
    return LOCALES.map((locale) => ({
      url: languages[locale],
      alternates: { languages },
    }))
  })
}

export default sitemap
