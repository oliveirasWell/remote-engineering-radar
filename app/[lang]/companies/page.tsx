import type { Metadata } from "next"
import { EmptyState } from "@/components/report/EmptyState/EmptyState"
import { PageTitle } from "@oliveiraswell/ds"
import { CompanySummary } from "@/components/report/CompanySummary/CompanySummary"
import { COMPANIES_PATH, companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { getCompanyDirectoryData } from "@/lib/report/get-company-directory-data"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"

type CompaniesPageProps = { params: Promise<{ lang: string }> }

export const generateMetadata = async ({ params }: CompaniesPageProps): Promise<Metadata> => {
  const locale = await routeLocale(params)
  const { companies } = messagesFor(locale)
  return {
    ...canonicalMetadata(COMPANIES_PATH, {}, undefined, locale),
    title: companies.title,
    description: companies.introduction,
  }
}

const CompaniesPage = async ({ params }: CompaniesPageProps) => {
  const locale = await routeLocale(params)
  const { companies: copy, countries, report } = messagesFor(locale)
  const companies = reportDatabaseConfigured() ? await getCompanyDirectoryData() : []

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <PageTitle as="h1">{copy.title}</PageTitle>
        <p className="text-lg text-muted-foreground">{copy.introduction}</p>
      </header>
      {companies.length === 0 ? (
        <EmptyState
          message={report.emptyCompanies}
          action={report.browseJobs}
          href={localizedPath(locale, "/jobs")}
        />
      ) : (
        <ul>
          {companies.map((company) => (
            <li key={company.id} className="border-b border-border py-4">
              <CompanySummary
                company={{ ...company, openEngineeringJobs: company.openJobs }}
                href={localizedPath(locale, companyPath(company.slug))}
              />
              <p className="mt-1 text-sm text-muted-foreground">
                {[
                  ...company.technologies,
                  ...company.countries.map((slug) => countries[slug]),
                ].join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default CompaniesPage
