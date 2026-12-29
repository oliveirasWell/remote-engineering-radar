export const SMARTRECRUITERS_SOURCE_NAME = "smartrecruiters"

export const SMARTRECRUITERS_API_BASE_URL = "https://api.smartrecruiters.com/v1/companies"

export const SMARTRECRUITERS_PAGE_SIZE = 100
export const SMARTRECRUITERS_MAX_PAGES = 50

// The API allows 10 requests a second and 8 at once; two in flight stays under both.
export const SMARTRECRUITERS_DETAIL_CONCURRENCY = 2

/** Company identifiers with remote engineering postings, checked 2026-12-28. */
export const SMARTRECRUITERS_COMPANIES: readonly string[] = [
  "Experian",
  "Endava",
  "NielsenIQ",
  "Devoteam",
  "Inetum2",
]
