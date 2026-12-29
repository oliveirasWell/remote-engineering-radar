import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache, Suspense } from "react"
import { PageTitle } from "@oliveiraswell/ds"
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup/NewsletterSignup"
import { JobCard } from "@/components/report/JobCard/JobCard"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import { TOUCH_LINK } from "@/components/site/constants"
import { JsonLd } from "@/components/seo/JsonLd/JsonLd"
import { COMPANIES_PATH, companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { newsletterEnabled } from "@/lib/newsletter/newsletter-enabled/newsletter-enabled"
import { getCompanyProfileData } from "@/lib/report/get-company-profile-data"
import { reportDatabaseConfigured } from "@/lib/report/report-database-configured"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { companyBreadcrumbData, companyData } from "@/lib/seo/structured-data/structured-data"
import { isSafeExternalUrl } from "@/lib/urls/external-url"
import { PRERENDER_PLACEHOLDER } from "../../constants"

type CompanyPageProps = {
  params: Promise<{ slug: string; lang: string }>
}

export const ensureStatic = "navigation"

export const generateStaticParams = () => [{ slug: PRERENDER_PLACEHOLDER }]

const readProfile = cache(
  async (slug: string) =>
    (reportDatabaseConfigured() ? await getCompanyProfileData(slug) : null) ?? notFound(),
)

export const generateMetadata = async ({ params }: CompanyPageProps): Promise<Metadata> => {
  const { company, jobs } = await readProfile((await params).slug)
  const locale = await routeLocale(params)
  const { companies } = messagesFor(locale)
  return {
    title: companies.metaTitle(company.name),
    description: companies.metaDescription(company.name, jobs.length),
    ...canonicalMetadata(companyPath(company.slug), {}, undefined, locale),
  }
}

const Company = async ({ params }: CompanyPageProps) => {
  const { company, jobs, signalDescriptions, technologies, countries } = await readProfile(
    (await params).slug,
  )
  const locale = await routeLocale(params)
  const messages = messagesFor(locale)
  const facets = [
    { title: messages.companies.technologies, values: technologies },
    { title: messages.companies.locations, values: countries.map((c) => messages.countries[c]) },
  ]

  return (
    <>
      <JsonLd data={companyBreadcrumbData(company, locale)} />
      <JsonLd data={companyData(company, locale)} />
      <Link href={localizedPath(locale, COMPANIES_PATH)} className={`${TOUCH_LINK} text-sm`}>
        {messages.companies.back}
      </Link>
      <header className="flex flex-col gap-2">
        <PageTitle as="h1">{company.name}</PageTitle>
        <p className="text-muted-foreground tabular-nums">{messages.home.openRoles(jobs.length)}</p>
        {isSafeExternalUrl(company.websiteUrl) ? (
          <a
            href={company.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className={`${TOUCH_LINK} text-sm`}
          >
            {messages.companyCard.viewCompany}
          </a>
        ) : null}
      </header>
      {facets
        .filter(({ values }) => values.length > 0)
        .map(({ title, values }) => (
          <section key={title} className="space-y-1">
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="text-sm">{values.join(" · ")}</p>
          </section>
        ))}
      {signalDescriptions.length > 0 ? (
        <section className="space-y-1">
          <h2 className="text-xl font-semibold">{messages.companyCard.hiringSignalLabel}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {signalDescriptions.map((description) => (
              <li key={description}>{description}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2 className="text-xl font-semibold">{messages.companies.openJobs}</h2>
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </section>
      <NewsletterSignup context="company" enabled={newsletterEnabled()} />
    </>
  )
}

const CompanyPage = ({ params }: CompanyPageProps) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-16">
    <Suspense fallback={<ReportLoading report="home" />}>
      <Company params={params} />
    </Suspense>
  </main>
)

export default CompanyPage
