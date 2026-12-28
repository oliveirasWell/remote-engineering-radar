import { REPOSITORY_URL } from "@/components/site/constants"
import { COMPANIES_PATH, companyPath } from "@/lib/companies/company-path"
import type { Company } from "@/lib/companies/types"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { EN_MESSAGES, messagesFor, type Locale } from "@/lib/i18n/messages"
import { JOB_MAX_AGE_MS, REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import { isoDay, weekEnd } from "@/lib/report/iso-week"
import { REPORTS_PATH, reportPath } from "@/lib/report/report-path"
import type { ReportJobDetail, WeeklyReport } from "@/lib/report/types"
import { isSafeExternalUrl } from "@/lib/urls/external-url"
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

/** Home, then each step down to the current page. */
const breadcrumbList = (locale: Locale, steps: { name: string; path: string }[]) => ({
  "@context": SCHEMA_CONTEXT,
  "@type": "BreadcrumbList",
  itemListElement: [{ name: messagesFor(locale).app.name, path: "/" }, ...steps].map(
    ({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absoluteUrl(localizedPath(locale, path)),
    }),
  ),
})

export const breadcrumbData = (
  { id, title }: Pick<ReportJobDetail, "id" | "title">,
  locale: Locale,
) =>
  breadcrumbList(locale, [
    { name: messagesFor(locale).navigation.jobs, path: "/jobs" },
    { name: title, path: `/jobs/${id}` },
  ])

export const companyBreadcrumbData = (
  { name, slug }: Pick<Company, "name" | "slug">,
  locale: Locale,
) =>
  breadcrumbList(locale, [
    { name: messagesFor(locale).navigation.companies, path: COMPANIES_PATH },
    { name, path: companyPath(slug) },
  ])

export const companyData = (
  { name, slug, websiteUrl }: Pick<Company, "name" | "slug" | "websiteUrl">,
  locale: Locale,
) => ({
  "@context": SCHEMA_CONTEXT,
  "@type": "Organization",
  name,
  url: absoluteUrl(localizedPath(locale, companyPath(slug))),
  ...(isSafeExternalUrl(websiteUrl) ? { sameAs: websiteUrl } : {}),
})

type ReportWeek = Pick<WeeklyReport, "week">

export const reportBreadcrumbData = ({ week }: ReportWeek, locale: Locale) =>
  breadcrumbList(locale, [
    { name: messagesFor(locale).navigation.reports, path: REPORTS_PATH },
    { name: week, path: reportPath(week) },
  ])

export const reportArticleData = (
  { week, start }: ReportWeek & Pick<WeeklyReport, "start">,
  description: string,
  locale: Locale,
) => {
  const publisher = { "@type": "Organization", name: EN_MESSAGES.app.name, url: absoluteUrl("/") }
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Article",
    headline: messagesFor(locale).reports.weekTitle(week),
    description,
    url: absoluteUrl(localizedPath(locale, reportPath(week))),
    inLanguage: locale,
    temporalCoverage: [start, weekEnd(start)].map(isoDay).join("/"),
    author: publisher,
    publisher,
  }
}

/** Google reads the description as HTML; listings are stored as plain text. */
const toHtml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br>")

/**
 * Null unless the listing itself states everything Google requires. One
 * unrecognized place or region (LATAM, worldwide) drops the whole posting:
 * naming only the recognized countries would misstate who can apply.
 */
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
    // The detail page 404s once the listing is older than this.
    validThrough: new Date(job.postedAt.getTime() + JOB_MAX_AGE_MS).toISOString(),
    // Applications happen on the source's site, never on this one.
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
