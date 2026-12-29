"use client"

import Link from "next/link"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { NavLink } from "@/components/site/NavLink/NavLink"
import { TEXT_LINK, TOUCH_LINK } from "@/components/site/constants"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import type { JobCountrySlug, JobFocusSlug } from "@/lib/jobs/constants"
import type { JobsPageData } from "@/lib/report/get-jobs-page-data"
import { withQuery } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { OPEN_TO_HUBS } from "./constants"

export const NewestJobs = ({
  jobs,
  total,
  country,
  focus,
}: JobsPageData & { country?: JobCountrySlug; focus?: JobFocusSlug }) => {
  const { locale, messages } = useI18n()
  // UTC so server and browser print the same day.
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" })

  return (
    <div className="flex flex-col gap-2">
      {jobs.length > 0 ? (
        <section aria-labelledby="newest-jobs">
          <h2 id="newest-jobs" className="text-xl font-semibold">
            {messages.home.newestJobs}
          </h2>
          <ul className="mt-2">
            {jobs.map((job) => (
              <li key={job.id} className="border-b border-border py-2">
                <Link
                  href={localizedPath(locale, `/jobs/${job.id}`)}
                  className={`${TEXT_LINK} inline-flex min-h-touch items-center`}
                >
                  {job.title}
                </Link>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {job.companyName ?? messages.jobCard.unknownCompany}
                  {job.postedAt ? (
                    <>
                      {" · "}
                      <time dateTime={job.postedAt.toISOString()}>{date.format(job.postedAt)}</time>
                    </>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
          {total > jobs.length ? (
            <Link
              href={localizedPath(locale, withQuery("/jobs", { country, focus }))}
              className={`${TOUCH_LINK} text-sm`}
            >
              {messages.home.seeAllJobs(total)}
            </Link>
          ) : null}
        </section>
      ) : null}
      <div className="flex flex-wrap gap-3 text-sm">
        {OPEN_TO_HUBS.map((slug) => (
          <NavLink key={slug} href={localizedPath(locale, withQuery("/jobs", { country: slug }))}>
            {messages.home.openTo(messages.countries[slug])}
          </NavLink>
        ))}
      </div>
    </div>
  )
}
