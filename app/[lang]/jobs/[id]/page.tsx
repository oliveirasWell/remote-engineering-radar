import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache, Suspense } from "react"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import { JsonLd } from "@/components/seo/JsonLd/JsonLd"
import { REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import { getJobDetailData } from "@/lib/report/get-jobs-page-data"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { breadcrumbData, jobPostingData } from "@/lib/seo/structured-data/structured-data"
import { PRERENDER_PLACEHOLDER } from "../../constants"
import { JobDetailHeading, JobDetailReport } from "./job-detail-presentation"
import { parseJobId } from "./parse-job-id"

type JobDetailPageProps = {
  params: Promise<{ id: string; lang: string }>
}

export const ensureStatic = "navigation"

export const generateStaticParams = () => [{ id: PRERENDER_PLACEHOLDER }]

const readJob = cache(async (jobId: string | undefined) => {
  if (!jobId) {
    notFound()
  }

  const { job } = await getJobDetailData(jobId)
  if (!job) {
    notFound()
  }
  return job
})

export const generateMetadata = async ({ params }: JobDetailPageProps): Promise<Metadata> => {
  const job = await readJob(parseJobId((await params).id))
  const locale = await routeLocale(params)
  const { jobDetailMeta, remote } = messagesFor(locale)
  const title = jobDetailMeta.title(job.title, job.companyName)
  const workModel = new Map(Object.entries(remote)).get(job.remotePolicy ?? "")
  return {
    title,
    description: `${[
      title,
      workModel && jobDetailMeta.workModel(workModel),
      job.technologies.length > 0 && jobDetailMeta.technologies(job.technologies.join(", ")),
      job.location &&
        job.location.toLowerCase() !== REMOTE_POLICY_REMOTE &&
        jobDetailMeta.location(job.location),
    ]
      .filter(Boolean)
      .join(". ")}.`,
    ...canonicalMetadata(`/jobs/${job.id}`, {}, undefined, locale),
  }
}

const JobDetail = async ({ params }: JobDetailPageProps) => {
  const job = await readJob(parseJobId((await params).id))
  const posting = jobPostingData(job)
  return (
    <>
      <JsonLd data={breadcrumbData(job, await routeLocale(params))} />
      {posting ? <JsonLd data={posting} /> : null}
      <JobDetailReport data={{ job }} />
    </>
  )
}

const JobDetailPage = ({ params }: JobDetailPageProps) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-16">
    <JobDetailHeading />
    <Suspense fallback={<ReportLoading report="jobs" />}>
      <JobDetail params={params} />
    </Suspense>
  </main>
)

export default JobDetailPage
