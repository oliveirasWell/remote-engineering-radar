/** Resend's default API limit is 2 requests/second on the Free plan. */
export const RESEND_MIN_INTERVAL_MS = 600

/** How far back the first digest looks when no earlier send is recorded. */
export const DIGEST_LOOKBACK_MS = 86_400_000

export const DIGEST_JOB_LIMIT = 50

/** Resend's maximum for one POST /emails/batch. */
export const DIGEST_BATCH_SIZE = 100

/** For pages whose URL carries a token. */
export const PRIVATE_PAGE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; form-action 'self'; base-uri 'none'",
}

export const RESEND_API_KEY_ENV = "RESEND_API_KEY"
export const RESEND_FROM_ENV = "RESEND_FROM"
export const RESEND_SEGMENT_ID_ENV = "RESEND_SEGMENT_ID"

const NEWSLETTER_REQUIRES_PREFIX = "Newsletter requires "

export const newsletterRequiresMessage = (missing: readonly string[]) =>
  `${NEWSLETTER_REQUIRES_PREFIX}${missing.join(", ")}`

/** Well past the 48-hour confirmation link. */
export const NEVER_CONFIRMED_RETENTION_MS = 7 * 86_400_000
