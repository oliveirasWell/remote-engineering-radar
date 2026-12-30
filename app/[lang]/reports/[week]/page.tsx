import type { Metadata } from "next"
import { TEXT_LINK, TOUCH_LINK } from "@/components/site/constants"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache, Suspense } from "react"
import { EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup/NewsletterSignup"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import { JsonLd } from "@/components/seo/JsonLd/JsonLd"
import { companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { messagesFor, type Locale } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { newsletterEnabled } from "@/lib/newsletter/newsletter-enabled/newsletter-enabled"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { formatWeekRange } from "@/lib/report/iso-week"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
import { REPORTS_PATH, reportPath } from "@/lib/report/report-path"
import type { WeeklyReport } from "@/lib/report/types"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { reportArticleData, reportBreadcrumbData } from "@/lib/seo/structured-data/structured-data"
import { PRERENDER_PLACEHOLDER } from "../../constants"

type WeeklyReportPageProps = { params: Promise<{ lang: string; week: string }> }

export const ensureStatic = "navigation"

export const generateStaticParams = () => [{ week: PRERENDER_PLACEHOLDER }]

const readReport = cache(async (week: string): Promise<WeeklyReport> => {
  const reports = reportDatabaseConfigured() ? await getWeeklyReports() : []
  return reports.find((report) => report.week === week) ?? notFound()
})

const overview = (report: WeeklyReport, locale: Locale): string =>
  messagesFor(locale).reports.overview(
    formatWeekRange(locale, report.start),
    report.total,
    report.companyCount,
  )

export const generateMetadata = async ({ params }: WeeklyReportPageProps): Promise<Metadata> => {
  const report = await readReport((await params).week)
  const locale = await routeLocale(params)
  return {
    ...canonicalMetadata(reportPath(report.week), {}, undefined, locale),
    title: messagesFor(locale).reports.weekTitle(report.week),
    description: overview(report, locale),
  }
}

type Item = { label: string; path?: string; count?: number }

const WeeklyReportBody = async ({ params }: WeeklyReportPageProps) => {
  const report = await readReport((await params).week)
  const locale = await routeLocale(params)
  const { companies, countries, focus, hub, jobs, reports, seniority } = messagesFor(locale)
  const description = overview(report, locale)

  const lists: { title: string; items: Item[] }[] = [
    {
      title: hub.topCompanies,
      items: report.companies.map(({ name, slug, openJobs }) => ({
        label: name,
        path: companyPath(slug),
        count: openJobs,
      })),
    },
    {
      title: companies.technologies,
      items: report.technologies.map((label) => ({ label })),
    },
    {
      title: companies.locations,
      items: report.countries.map((slug) => ({
        label: countries[slug],
        path: `/jobs?country=${slug}`,
      })),
    },
    {
      title: jobs.focusLabel,
      items: report.focus.map(({ slug, count }) => ({
        label: focus[slug],
        path: `/jobs?focus=${slug}`,
        count,
      })),
    },
    {
      title: jobs.seniority,
      items: report.seniority.map(({ slug, count }) => ({
        label: seniority[slug],
        path: `/jobs?seniority=${slug}`,
        count,
      })),
    },
  ]

  return (
    <EditorialPage title={reports.weekTitle(report.week)} introduction={description} sections={[]}>
      <JsonLd data={reportBreadcrumbData(report, locale)} />
      <JsonLd data={reportArticleData(report, description, locale)} />
      <div className="space-y-1 border border-border bg-card p-4 tabular-nums">
        <p className="text-xl font-semibold">{reports.jobCount(report.total)}</p>
        {report.inProgress ? <p className="text-sm">{reports.inProgress}</p> : null}
      </div>
      {lists
        .filter(({ items }) => items.length > 0)
        .map(({ title, items }) => (
          <section key={title} className="space-y-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
              {items.map(({ label, path, count }) => (
                <li key={label}>
                  {path ? (
                    <Link href={localizedPath(locale, path)} className={TEXT_LINK}>
                      {label}
                    </Link>
                  ) : (
                    <span>{label}</span>
                  )}
                  {count === undefined ? null : ` (${count})`}
                </li>
              ))}
            </ul>
          </section>
        ))}
      <p className="text-sm text-muted-foreground">{reports.method}</p>
      <NewsletterSignup context="report" enabled={newsletterEnabled()} />
      <p>
        <Link href={localizedPath(locale, REPORTS_PATH)} className={TOUCH_LINK}>
          {reports.back}
        </Link>
      </p>
    </EditorialPage>
  )
}

const WeeklyReportPage = ({ params }: WeeklyReportPageProps) => (
  <Suspense fallback={<ReportLoading report="jobs" />}>
    <WeeklyReportBody params={params} />
  </Suspense>
)

export default WeeklyReportPage
