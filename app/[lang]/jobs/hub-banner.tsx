"use client"

import { TEXT_LINK } from "@/components/site/constants"
import Link from "next/link"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { companyPath } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { JOB_COUNTRY_ELIGIBLE_REGIONS } from "@/lib/jobs/constants"
import type { Locale, messagesFor } from "@/lib/i18n/messages"
import type { HubStats } from "@/lib/report/types"
import type { IndexableFilter } from "@/lib/seo/indexable-filter/indexable-filter"

const hubIntro = (
  filter: IndexableFilter,
  locale: Locale,
  { countries, focus, hub, seniority, seo }: ReturnType<typeof messagesFor>,
): [title: string, description: string] => {
  if (filter.country) {
    const places = [filter.country, ...JOB_COUNTRY_ELIGIBLE_REGIONS[filter.country]].map(
      (slug) => countries[slug as keyof typeof countries],
    )
    return [
      seo.countryJobsTitle(countries[filter.country]),
      hub.countryScope(new Intl.ListFormat(locale, { type: "disjunction" }).format(places)),
    ]
  }
  if (filter.focus) {
    return [seo.focusJobsTitle(focus[filter.focus]), hub.focus[filter.focus]]
  }
  const level = seniority[filter.seniority]
  return [seo.seniorityJobsTitle(level), hub.seniorityScope(level)]
}

export const HubBanner = ({ filter, stats }: { filter: IndexableFilter; stats: HubStats }) => {
  const { locale, messages } = useI18n()
  const { countries, hub } = messages
  const [title, description] = hubIntro(filter, locale, messages)

  const facets = [
    { label: messages.companies.technologies, values: stats.technologies },
    {
      label: messages.companies.locations,
      values: stats.countries.map((slug) => countries[slug]),
    },
  ]

  return (
    <section
      aria-labelledby="hub-title"
      className="space-y-3 border border-border bg-card p-4 text-sm"
    >
      <h2 id="hub-title" className="text-xl font-semibold">
        {title}
      </h2>
      <p className="text-muted-foreground">
        {description} <span>{hub.curation}</span>
      </p>
      <p className="font-semibold tabular-nums">{hub.totalJobs(stats.total)}</p>
      <dl className="space-y-2 tabular-nums">
        <div>
          <dt className="font-semibold">{hub.topCompanies}</dt>
          <dd>
            <ul className="flex flex-wrap gap-x-3">
              {stats.companies.map((company) => (
                <li key={company.slug}>
                  <Link
                    href={localizedPath(locale, companyPath(company.slug))}
                    className={TEXT_LINK}
                  >
                    {company.name}
                  </Link>{" "}
                  ({company.openJobs})
                </li>
              ))}
            </ul>
          </dd>
        </div>
        {facets
          .filter(({ values }) => values.length > 0)
          .map(({ label, values }) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd className="flex flex-wrap gap-x-3">
                {values.map((value) => (
                  <span key={value}>{value}</span>
                ))}
              </dd>
            </div>
          ))}
      </dl>
    </section>
  )
}
