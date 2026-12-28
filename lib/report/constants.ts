import { EN_MESSAGES } from "@/lib/i18n/messages"

export const COMPANIES_PAGE_LIMIT = 100

/** Jobs rendered under each company; the rest are one link away. */
export const COMPANY_JOBS_PREVIEW_LIMIT = 5
export const COMPANY_DETAILS_API_PATH = "/api/company-details"

/**
 * Ingest writes once a day from GitHub Actions, which cannot reach the Next
 * runtime to revalidate, so this window is what bounds staleness.
 */
export const REPORT_CACHE_LIFE = {
  stale: 300,
  revalidate: 3600,
  expire: 86_400,
} as const

/** Window used when the catalog has only one completed ingest. */
export const INGEST_NEW_JOBS_LOOKBACK_MS = 1000 * 60 * 60 * 24
export const EMPTY_COMPANIES_MESSAGE = EN_MESSAGES.report.emptyCompanies
export const REPORT_ERROR_MESSAGE = EN_MESSAGES.report.error

export const HOME_NEWEST_JOBS_LIMIT = 5
