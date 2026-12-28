"use client"

import { useId, useState } from "react"
import { Button, Input } from "@oliveiraswell/ds"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import {
  JOB_FOCUS_FILTER_OPTIONS,
  type JobCountrySlug,
  type JobFocusSlug,
} from "@/lib/jobs/constants"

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
            <select name="focus" className="rounded border border-border bg-card px-3 py-2">
              {JOB_FOCUS_FILTER_OPTIONS.map(({ slug }) => (
                <option key={slug} value={slug}>
                  {messages.focus[slug]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-1 flex-col gap-1 text-sm">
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

/**
 * The members area signs the reader in and manages the digest; this link
 * carries the lane the reader is looking at. A plain anchor: another app.
 */
const AreaEmailLink = ({
  areaUrl,
  focus,
  country,
}: Pick<NewsletterSignupProps, "focus" | "country"> & { areaUrl: string }) => {
  const { locale, messages } = useI18n()
  const url = new URL("/newsletter", areaUrl)
  if (focus) {
    url.searchParams.set("focus", focus)
  }
  if (country) {
    url.searchParams.set("country", country)
  }
  url.searchParams.set("locale", locale)
  return (
    <a
      href={url.toString()}
      rel="nofollow"
      className="inline-flex min-h-[44px] items-center self-start font-medium text-foreground underline underline-offset-2"
    >
      {messages.newsletter.emailInArea}
    </a>
  )
}

/** The members area, when configured, replaces the on-page form. */
export const NewsletterSignup = ({ enabled, focus, country, context }: NewsletterSignupProps) => {
  const { messages } = useI18n()
  const titleId = useId()
  // Inlined at build time; set only where the members area is live.
  const areaUrl = process.env.NEXT_PUBLIC_AREA_URL
  if (!areaUrl && !enabled) {
    return null
  }
  const link = areaUrl ? <AreaEmailLink areaUrl={areaUrl} focus={focus} country={country} /> : null
  if (link && !context) {
    return link
  }
  const { title, description } = context
    ? messages.newsletter.contexts[context]
    : messages.newsletter
  return (
    <section aria-labelledby={titleId} className="rounded border border-border bg-card p-4">
      <h2 id={titleId} className="font-semibold">
        {title}
      </h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      {context && country ? (
        <p className="text-sm text-muted-foreground">
          {messages.newsletter.countryScope(messages.countries[country])}
        </p>
      ) : null}
      {link ?? <SubscribeForm focus={focus} country={country} />}
    </section>
  )
}
