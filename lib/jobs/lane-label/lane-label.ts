import type { EN_MESSAGES } from "@/lib/i18n/messages"
import type { JobCountrySlug, JobFocusSlug } from "@/lib/jobs/constants"

/** The reader's focus and country as one label; empty when neither is set. */
export const laneLabel = (
  messages: typeof EN_MESSAGES,
  { focus, country }: { focus?: JobFocusSlug; country?: JobCountrySlug },
) =>
  [focus && messages.focus[focus], country && messages.countries[country]]
    .filter(Boolean)
    .join(" · ")
