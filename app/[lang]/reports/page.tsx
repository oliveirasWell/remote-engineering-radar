import type { Metadata } from "next"
import { EmptyState } from "@/components/report/EmptyState/EmptyState"
import Link from "next/link"
import { EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { formatWeekRange } from "@/lib/report/iso-week"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
import { REPORTS_PATH, reportPath } from "@/lib/report/report-path"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"

type ReportsPageProps = { params: Promise<{ lang: string }> }

export const generateMetadata = async ({ params }: ReportsPageProps): Promise<Metadata> => {
  const locale = await routeLocale(params)
  const { reports } = messagesFor(locale)
  return {
    ...canonicalMetadata(REPORTS_PATH, {}, undefined, locale),
    title: reports.title,
    description: reports.introduction,
  }
}

const ReportsPage = async ({ params }: ReportsPageProps) => {
  const locale = await routeLocale(params)
  const { reports, report } = messagesFor(locale)
  const weeks = reportDatabaseConfigured() ? await getWeeklyReports() : []

  return (
    <EditorialPage title={reports.title} introduction={reports.introduction} sections={[]}>
      {weeks.length === 0 ? (
        <EmptyState
          message={reports.empty}
          action={report.browseJobs}
          href={localizedPath(locale, "/jobs")}
        />
      ) : (
        <ul>
          {weeks.map(({ week, start, total }) => (
            <li key={week} className="border-b border-border py-4">
              <Link
                href={localizedPath(locale, reportPath(week))}
                className="inline-flex min-h-touch items-center font-semibold underline underline-offset-2"
              >
                {reports.weekTitle(week)}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {formatWeekRange(locale, start)} · {reports.jobCount(total)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </EditorialPage>
  )
}

export default ReportsPage
