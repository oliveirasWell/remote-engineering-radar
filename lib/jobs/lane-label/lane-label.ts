import type { Messages } from "@/lib/i18n/messages"
import type { JobCountrySlug, JobFocusSlug } from "@/lib/jobs/constants"

export const laneLabel = (
  messages: Messages,
  { focus, country }: { focus?: JobFocusSlug; country?: JobCountrySlug },
) =>
  [focus && messages.focus[focus], country && messages.countries[country]]
    .filter(Boolean)
    .join(" · ")
