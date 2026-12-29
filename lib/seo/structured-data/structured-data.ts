import { REPOSITORY_URL } from "@/components/site/constants"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { EN_MESSAGES, messagesFor, type Locale } from "@/lib/i18n/messages"
import { JOB_MAX_AGE_MS, REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import type { ReportJobDetail } from "@/lib/report/types"
import { siteOrigin } from "../site-origin/site-origin"
import { COUNTRY_NAMES, SNIPPET_ONLY_SOURCES } from "./constants"

const SCHEMA_CONTEXT = "https://schema.org"

const absoluteUrl = (path: string): string => new URL(path, siteOrigin()).href

export const websiteData = () => ({
  "@context": SCHEMA_CONTEXT,
  "@type": "WebSite",
  name: EN_MESSAGES.app.name,
  url: absoluteUrl("/"),
})

export const organizationData = () => ({
  "@context": SCHEMA_CONTEXT,
  "@type": "Organization",
  name: EN_MESSAGES.app.name,
  url: absoluteUrl("/"),
  logo: absoluteUrl("/icon.png"),
  sameAs: [REPOSITORY_URL],
})

export const breadcrumbData = (
  { id, title }: Pick<ReportJobDetail, "id" | "title">,
  locale: Locale,
) => {
  const { app, navigation } = messagesFor(locale)
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: [
      { name: app.name, path: "/" },
      { name: navigation.jobs, path: "/jobs" },
      { name: title, path: `/jobs/${id}` },
    ].map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absoluteUrl(localizedPath(locale, path)),
    })),
  }
}

const toHtml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br>")

export const jobPostingData = (job: ReportJobDetail) => {
  const description = job.description?.trim()
  const countries = job.countries.map((slug) => COUNTRY_NAMES.get(slug))
  if (
    !description ||
    !job.postedAt ||
    !job.company ||
    job.remotePolicy !== REMOTE_POLICY_REMOTE ||
    SNIPPET_ONLY_SOURCES.has(job.source) ||
    countries.length === 0 ||
    countries.includes(undefined)
  ) {
    return null
  }

  const { name, websiteUrl, logoUrl } = job.company
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "JobPosting",
    title: job.title,
    description: toHtml(description),
    datePosted: job.postedAt.toISOString(),
    validThrough: new Date(job.postedAt.getTime() + JOB_MAX_AGE_MS).toISOString(),
    directApply: false,
    hiringOrganization: {
      "@type": "Organization",
      name,
      ...(websiteUrl ? { sameAs: websiteUrl } : {}),
      ...(logoUrl ? { logo: logoUrl } : {}),
    },
    jobLocationType: "TELECOMMUTE",
    applicantLocationRequirements: countries.map((country) => ({
      "@type": "Country",
      name: country,
    })),
  }
}
