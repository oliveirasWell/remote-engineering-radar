import type { Locale } from "@/lib/i18n/messages"
import type { JobCountrySlug, JobFocusSlug } from "@/lib/jobs/constants"
import { withQuery } from "@/lib/seo/canonical-metadata/canonical-metadata"

const AREA_SAVE_PATH = "/save"
const AREA_NEWSLETTER_PATH = "/newsletter"

/** The members area origin; undefined unless it is a usable web address. */
export const areaUrl = () => {
  // Spelled out so that Next.js inlines it at build time.
  const value = process.env.NEXT_PUBLIC_AREA_URL?.trim() ?? ""
  return /^https?:\/\//.test(value) && URL.canParse(value) ? new URL(value).origin : undefined
}

export const areaSaveUrl = () => {
  const base = areaUrl()
  return base && `${base}${AREA_SAVE_PATH}`
}

export const areaNewsletterUrl = ({
  focus,
  country,
  locale,
}: {
  focus?: JobFocusSlug
  country?: JobCountrySlug
  locale: Locale
}) => {
  const base = areaUrl()
  return base && withQuery(`${base}${AREA_NEWSLETTER_PATH}`, { focus, country, locale })
}
