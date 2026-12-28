// Public deployment documented in specs/014-observability.md.
export const DEFAULT_SITE_ORIGIN = "https://remote-engineering-radar.vercel.app"
export const SITE_URL_ERROR =
  "SITE_URL must be an absolute HTTP(S) origin without credentials, path, query, or fragment."

/**
 * A single country, focus, or seniority view is indexed only with at least this many
 * jobs, so search engines never see near-empty pages.
 */
export const MIN_INDEXABLE_JOBS = 10

export const GUIDE_PATH = "/how-it-works"
export const PRIVACY_PATH = "/privacy"
export const TERMS_PATH = "/terms"
export const CONTACT_PATH = "/contact"

/**
 * Each job takes one URL per language, so this keeps the single file well
 * under the protocol limits of 50,000 URLs and 50 MB.
 */
export const SITEMAP_MAX_JOBS = 10_000
