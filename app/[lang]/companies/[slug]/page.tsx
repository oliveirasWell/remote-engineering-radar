import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache, Suspense } from "react"
import { ReportLoading } from "@/components/report/ReportLoading/ReportLoading"
import { JsonLd } from "@/components/seo/JsonLd/JsonLd"
import { companyPath } from "@/lib/companies/company-path"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { newsletterEnabled } from "@/lib/newsletter/newsletter-enabled/newsletter-enabled"
import { getCompanyProfileData } from "@/lib/report/get-company-profile-data"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { companyBreadcrumbData, companyData } from "@/lib/seo/structured-data/structured-data"
import { CompanyBackLink } from "./company-back-link"
import { CompanyProfileReport } from "./company-profile"

type CompanyPageProps = {
  params: Promise<{ slug: string; lang: string }>
}

const readProfile = cache(async (slug: string) => (await getCompanyProfileData(slug)) ?? notFound())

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
  const profile = await readProfile((await params).slug)
  const locale = await routeLocale(params)
  return (
    <>
      <JsonLd data={companyBreadcrumbData(profile.company, locale)} />
      <JsonLd data={companyData(profile.company, locale)} />
      <CompanyProfileReport profile={profile} newsletterEnabled={newsletterEnabled()} />
    </>
  )
}

const CompanyPage = ({ params }: CompanyPageProps) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-16">
    <CompanyBackLink />
    <Suspense fallback={<ReportLoading report="home" />}>
      <Company params={params} />
    </Suspense>
  </main>
)

export default CompanyPage
