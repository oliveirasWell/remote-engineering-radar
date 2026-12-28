"use client"

import { TOUCH_LINK } from "@/components/site/constants"
import { Button } from "@oliveiraswell/ds"
import Link from "next/link"
import { useEffect, useState, useSyncExternalStore } from "react"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { JOB_CLICK_PATH, REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import { isSafeExternalUrl } from "@/lib/urls/external-url"
import type { ReportJobCard } from "@/lib/report/types"
import { formatRelativeTime } from "@/lib/report/format"
import { hiddenJobsStore } from "./hidden-jobs-store"

type JobCardProps = {
  job: ReportJobCard & { company?: { slug: string } | null }
  headingAs?: "h2" | "h3"
}

export const JobCard = ({ job, headingAs: Heading = "h3" }: JobCardProps) => {
  const {
    locale,
    messages: { jobCard, remote, report },
  } = useI18n()
  const isHidden = useSyncExternalStore(
    hiddenJobsStore.subscribe,
    () => hiddenJobsStore.has(job.id),
    () => false,
  )
  const [clickCount, setClickCount] = useState(job.clickCount)
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0)
    return () => window.clearTimeout(timer)
  }, [])
  const remotePolicy =
    new Map(Object.entries(remote)).get(job.remotePolicy ?? "") ?? job.remotePolicy
  const meta = [remotePolicy, job.location].filter(Boolean).join(" · ")
  // A company page lists remote roles only, so only a remote job guarantees one.
  const companySlug = job.remotePolicy === REMOTE_POLICY_REMOTE ? job.company?.slug : undefined
  const companyName = job.companyName ?? jobCard.unknownCompany

  const handleHide = () => {
    if (window.confirm(jobCard.hideConfirmation)) {
      hiddenJobsStore.hide(job.id)
    }
  }

  const revertClick = () => {
    setClickCount((count) => Math.max(0, count - 1))
  }

  const handleViewOriginal = () => {
    setClickCount((count) => count + 1)
    void fetch(JOB_CLICK_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: job.id }),
      keepalive: true,
    })
      .then(async (response) => {
        if (!response.ok) {
          revertClick()
          return
        }
        const payload: unknown = await response.json()
        if (
          typeof payload === "object" &&
          payload !== null &&
          "clickCount" in payload &&
          typeof payload.clickCount === "number"
        ) {
          setClickCount(payload.clickCount)
        }
      })
      .catch(revertClick)
  }

  if (isHidden) {
    return null
  }

  return (
    <article className="border-b border-border py-5">
      <Heading className="text-lg font-semibold tracking-tight">
        <Link
          href={localizedPath(locale, `/jobs/${job.id}`)}
          className="text-muted-foreground underline underline-offset-2"
        >
          {job.title}
        </Link>
      </Heading>
      <p className="mt-1 text-sm text-muted-foreground">
        {companySlug ? (
          <Link
            href={localizedPath(locale, companyPath(companySlug))}
            className="underline underline-offset-2"
          >
            {companyName}
          </Link>
        ) : (
          companyName
        )}
      </p>
      {job.technologies.length > 0 ? (
        <p className="mt-2 text-sm">{job.technologies.join(" · ")}</p>
      ) : null}
      {meta ? <p className="mt-1 text-sm text-muted-foreground">{meta}</p> : null}
      <p className="mt-1 text-sm text-muted-foreground">
        {jobCard.postedLabel}:{" "}
        <time dateTime={job.postedAt?.toISOString()}>
          {now
            ? formatRelativeTime(job.postedAt, now, locale)
            : (job.postedAt?.toISOString().slice(0, 10) ?? report.unknownTime)}
        </time>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        {isSafeExternalUrl(job.url) ? (
          <a
            href={job.url}
            target="_blank"
            rel="noreferrer"
            className={`${TOUCH_LINK} text-sm`}
            onClick={handleViewOriginal}
          >
            {jobCard.viewOriginal}
          </a>
        ) : null}
        <Button
          variant="link"
          type="button"
          className="min-h-touch text-sm no-underline hover:text-foreground hover:underline"
          onClick={handleHide}
        >
          {jobCard.hideAction}
        </Button>
      </div>
      {clickCount > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {jobCard.clickedCount(clickCount)}
        </p>
      ) : null}
    </article>
  )
}
