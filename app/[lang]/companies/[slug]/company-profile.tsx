"use client"

import { TOUCH_LINK } from "@/components/site/constants"
import { PageTitle } from "@oliveiraswell/ds"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup/NewsletterSignup"
import { JobCard } from "@/components/report/JobCard/JobCard"
import type { CompanyProfile } from "@/lib/report/types"
import { isSafeExternalUrl } from "@/lib/urls/external-url"

export const CompanyProfileReport = ({
  profile,
  newsletterEnabled,
}: {
  profile: CompanyProfile
  newsletterEnabled: boolean
}) => {
  const { messages } = useI18n()
  const { company, jobs, signalDescriptions } = profile
  const facets = [
    { title: messages.companies.technologies, values: profile.technologies },
    {
      title: messages.companies.locations,
      values: profile.countries.map((slug) => messages.countries[slug]),
    },
  ]

  return (
    <>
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
      <NewsletterSignup context="company" enabled={newsletterEnabled} />
    </>
  )
}
