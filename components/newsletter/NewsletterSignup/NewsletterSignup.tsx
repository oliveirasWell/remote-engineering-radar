"use client"

import { useId, useState } from "react"
import { Button, buttonVariants, Input, Select } from "@oliveiraswell/ds"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import {
  JOB_FOCUS_FILTER_OPTIONS,
  type JobCountrySlug,
  type JobFocusSlug,
} from "@/lib/jobs/constants"
import { areaNewsletterUrl } from "@/lib/area/area-url/area-url"
import { laneLabel } from "@/lib/jobs/lane-label/lane-label"

type NewsletterSignupProps = {
  /** Whether this deployment can send the confirmation email. */
  enabled: boolean
  /** Without one, the reader picks the lane in the form. */
  focus?: JobFocusSlug
  country?: JobCountrySlug
  /** The editorial surface; omitted on the report's own lane view. */
  context?: "company" | "hub" | "report"
}

const SubscribeForm = ({ focus, country }: Pick<NewsletterSignupProps, "focus" | "country">) => {
  const { locale, messages } = useI18n()
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")
  const statusMessages: Record<string, string> = {
    sent: messages.newsletter.sent,
    error: messages.newsletter.error,
  }

  const subscribe = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus("sending")
    const form = event.currentTarget
    const fields = new FormData(form)
    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fields.get("email"),
          focus: focus ?? fields.get("focus"),
          country: country ?? null,
          locale,
        }),
      })
      setStatus(response.ok ? "sent" : "error")
      if (response.ok) {
        form.reset()
      }
    } catch {
      setStatus("error")
    }
  }

  return (
    <>
      <form onSubmit={subscribe} className="mt-3 flex flex-wrap items-end gap-2">
        {focus ? null : (
          <label className="flex flex-col gap-1 text-sm">
            {messages.jobs.focusLabel}
            <Select name="focus">
              {JOB_FOCUS_FILTER_OPTIONS.map(({ slug }) => (
                <option key={slug} value={slug}>
                  {messages.focus[slug]}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="flex flex-1 basis-56 flex-col gap-1 text-sm">
          {messages.newsletter.email}
          <Input name="email" type="email" required maxLength={254} autoComplete="email" />
        </label>
        <Button type="submit" disabled={status === "sending"} variant="primary">
          {status === "sending" ? messages.newsletter.sending : messages.newsletter.submit}
        </Button>
      </form>
      <p aria-live="polite" className="mt-2 text-sm">
        {statusMessages[status] ?? null}
      </p>
    </>
  )
}

/** The members area, when configured, replaces the on-page form. */
export const NewsletterSignup = ({ enabled, focus, country, context }: NewsletterSignupProps) => {
  const { locale, messages } = useI18n()
  const titleId = useId()
  const areaHref = areaNewsletterUrl({ focus, country, locale })
  if (!areaHref && !enabled) {
    return null
  }
  const lane = laneLabel(messages, { focus, country })
  const laneNote = lane ? (
    <p className="text-sm text-muted-foreground">{messages.newsletter.laneScope(lane)}</p>
  ) : null
  // The members area signs the reader in and manages the digest; the link
  // carries the lane the reader is looking at. A plain anchor: another app.
  const link = areaHref ? (
    <a
      href={areaHref}
      rel="nofollow"
      className={buttonVariants({ variant: "primary", className: "mt-2 self-start" })}
    >
      {messages.newsletter.emailInArea}
    </a>
  ) : null
  if (link && !context) {
    return (
      <div className="flex flex-col">
        {laneNote}
        {link}
      </div>
    )
  }
  const { title, description } = context
    ? messages.newsletter.contexts[context]
    : messages.newsletter
  return (
    <section aria-labelledby={titleId} className="border border-border bg-card p-4">
      <h2 id={titleId} className="font-semibold">
        {title}
      </h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      {laneNote}
      {link ?? <SubscribeForm focus={focus} country={country} />}
    </section>
  )
}
