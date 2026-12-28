"use client"

import { TEXT_LINK, TOUCH_LINK } from "@/components/site/constants"
import Link from "next/link"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { jobSourceLabel } from "@/lib/jobs/source-labels/source-labels"
import { JobCard } from "@/components/report/JobCard/JobCard"
import { explanationForReason } from "@/lib/report/explanation-for-reason/explanation-for-reason"
import { Alert, Button, PageTitle } from "@oliveiraswell/ds"
import { GUIDE_PATH } from "@/lib/seo/constants"
import type { JobDetailData } from "@/lib/report/get-jobs-page-data"

export const JobDetailReport = ({
  data,
  hasError,
}: {
  data: JobDetailData
  hasError?: boolean
}) => {
  const { locale, messages } = useI18n()

  if (hasError) {
    return <Alert className="text-sm">{messages.report.error}</Alert>
  }

  if (!data.job) {
    return <p className="text-sm text-muted-foreground">{messages.jobs.notFound}</p>
  }

  const { jobDetail } = messages
  const reasons = new Map(Object.entries(messages.jobReasons))
  const listing = data.job.description?.trim() ?? ""
  // Inlined at build time; the area is a separate application.
  const areaUrl = process.env.NEXT_PUBLIC_AREA_URL

  return (
    <>
      <PageTitle as="h1">{data.job.title}</PageTitle>
      <p className="text-sm text-foreground">{jobDetail.score(data.job.score)}</p>
      {areaUrl ? (
        // A GET form, not a link: crawlers follow one unique href per job.
        <form action={`${areaUrl}/save`} method="get">
          <input type="hidden" name="job" value={data.job.id} />
          <Button type="submit" variant="link" className="min-h-touch font-medium text-foreground">
            {jobDetail.save}
          </Button>
        </form>
      ) : null}
      <JobCard job={data.job} headingAs="h2" />
      {data.job.reasons.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{jobDetail.reasonsTitle}</h2>
          <ul className="list-disc space-y-3 pl-5 text-sm text-muted-foreground">
            {data.job.reasons.map((reason) => (
              <li key={reason}>
                <span className="font-medium text-foreground">{reasons.get(reason) ?? reason}</span>
                <span className="mt-1 block">
                  {explanationForReason(reason, jobDetail.reasonText, jobDetail.technology)}
                </span>
              </li>
            ))}
          </ul>
          <p>{jobDetail.verify}</p>
          <Link href={localizedPath(locale, GUIDE_PATH)} className={TEXT_LINK}>
            {messages.navigation.guide}
          </Link>
        </section>
      ) : null}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{jobDetail.listingTitle}</h2>
        {listing ? (
          <>
            <p className="text-sm text-muted-foreground">
              {jobDetail.listingAttribution(jobSourceLabel(data.job.source))}
            </p>
            <p className="text-sm leading-6 whitespace-pre-line text-foreground">{listing}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{jobDetail.listingMissing}</p>
        )}
      </section>
    </>
  )
}

export const JobDetailHeading = () => {
  const { locale, messages } = useI18n()
  return (
    <Link href={localizedPath(locale, "/jobs")} className={`${TOUCH_LINK} text-sm`}>
      {messages.jobs.backToJobs}
    </Link>
  )
}
