import type { MetadataRoute } from "next"
import { cacheLife } from "next/cache"
import { COMPANIES_PATH, companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES } from "@/lib/i18n/messages"
import { REPORT_CACHE_LIFE } from "@/lib/report/constants"
import { getCompanyDirectoryData } from "@/lib/report/get-company-directory-data"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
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

const sitemapFilterPaths = async (): Promise<string[]> => {
  const counts = await Promise.all(INDEXABLE_FILTERS.map((filter) => filterJobCount(filter)))
  return INDEXABLE_FILTERS.filter((_filter, index) => counts[index] >= MIN_INDEXABLE_JOBS).flatMap(
    (filter) => {
      const query = new URLSearchParams(Object.entries(filter)).toString()
      return filter.seniority ? [`/jobs?${query}`] : [`/?${query}`, `/jobs?${query}`]
    },
  )
}

const sitemapData = async () => {
  if (!reportDatabaseConfigured()) {
    return { jobs: [], filterPaths: [], companies: [], reports: [] }
  }
  return {
    jobs: await sitemapJobs(),
    filterPaths: await sitemapFilterPaths(),
    companies: await getCompanyDirectoryData(),
    reports: await getWeeklyReports(),
  }
}

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)
  const { jobs, filterPaths, companies, reports } = await sitemapData()
  const origin = siteOrigin()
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
