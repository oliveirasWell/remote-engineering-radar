import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { RESEND_API_KEY_ENV, RESEND_FROM_ENV, RESEND_SEGMENT_ID_ENV } from "../constants"

/** Whether signup can store the address and send its confirmation link. */
export const newsletterEnabled = () =>
  Boolean(
    process.env[DATABASE_URL_ENV]?.trim() &&
    process.env[RESEND_API_KEY_ENV]?.trim() &&
    process.env[RESEND_FROM_ENV]?.trim() &&
    process.env[RESEND_SEGMENT_ID_ENV]?.trim() &&
    (process.env.VERCEL_ENV !== "preview" || process.env.SITE_URL?.trim()),
  )
