"use client"

import { EmptyState } from "@/components/report/EmptyState/EmptyState"
import { NavLink } from "@/components/site/NavLink/NavLink"
import { TEXT_LINK, TOUCH_LINK } from "@/components/site/constants"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { JobCard } from "@/components/report/JobCard/JobCard"
import { Alert, Button, Input, PageTitle, Select } from "@oliveiraswell/ds"
import type { JobFilters, JobsPageData } from "@/lib/report/get-jobs-page-data"
import { TECHNOLOGY_NAMES } from "@/lib/classification/constants"
import { JOB_FOCUS_FILTER_OPTIONS } from "@/lib/jobs/constants"
import { GUIDE_PATH } from "@/lib/seo/constants"
import { singleIndexableFilter } from "@/lib/seo/indexable-filter/indexable-filter"
import Link from "next/link"
import { JOB_SEARCH_MAX_LENGTH, JOBS_MAX_PAGE, JOBS_PAGE_LIMIT } from "./constants"

const jobsHref = (filters: JobFilters) => {
  const entries: Array<[string, string | number | undefined]> = [
    ["technology", filters.technology],
    ["seniority", filters.seniority],
    ["remote", filters.remote],
    ["country", filters.country],
    ["minimumScore", filters.minimumScore],
    ["company", filters.company],
    ["focus", filters.focus],
    ["q", filters.q],
    ["page", filters.page],
  ]
  const params = new URLSearchParams(
    entries
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [name, String(value)]),
  )
  const query = params.toString()
  return query ? `/jobs?${query}` : "/jobs"
}

/**
 * Crawlers may walk the views that can be indexed, page by page. Any other
 * combination is always noindex, so following it only costs requests.
 */
const crawlRel = (filters: JobFilters) => {
  const view = { ...filters, limit: undefined, page: undefined }
  return jobsHref(view) === "/jobs" || singleIndexableFilter(view) ? undefined : "nofollow"
}

export const JobsReport = ({
  data,
  filters,
  hasError,
}: {
  data: JobsPageData
  filters: JobFilters
  hasError?: boolean
}) => {
  const { locale, messages } = useI18n()
  const fields = [
    {
      name: "technology",
      options: TECHNOLOGY_NAMES.map((value) => [value, value]),
    },
    { name: "seniority", options: Object.entries(messages.seniority) },
    { name: "remote", options: Object.entries(messages.remote) },
    { name: "country", options: Object.entries(messages.countries) },
  ] as const
  const { page = 1 } = filters
  const pages = Math.min(Math.ceil(data.total / JOBS_PAGE_LIMIT), JOBS_MAX_PAGE)
  const firstPage = { ...filters, page: undefined }
  const jobsLink = (target: JobFilters) => ({
    href: localizedPath(locale, jobsHref(target)),
    rel: crawlRel(target),
  })
  const [emptyText, emptyAction, emptyTarget] =
    data.total === 0
      ? [messages.jobs.empty, messages.jobs.clearFilters, {}]
      : [messages.jobs.emptyPage, messages.jobs.firstPage, firstPage]

  return (
    <>
      {hasError ? <Alert className="text-sm">{messages.report.error}</Alert> : null}

      {/* Switching focus keeps the other filters and the search; the page resets. */}
      <nav aria-label={messages.jobs.focusLabel} className="flex flex-wrap gap-3 text-sm">
        <NavLink
          {...jobsLink({ ...firstPage, focus: undefined })}
          current={filters.focus ? undefined : "true"}
        >
          {messages.jobs.focusAll}
        </NavLink>
        {JOB_FOCUS_FILTER_OPTIONS.map((option) => (
          <NavLink
            key={option.slug}
            {...jobsLink({ ...firstPage, focus: option.slug })}
            current={filters.focus === option.slug ? "true" : undefined}
          >
            {messages.focus[option.slug]}
          </NavLink>
        ))}
      </nav>

      <section aria-labelledby="job-filters">
        <h2 id="job-filters" className="sr-only">
          {messages.jobs.filtersHeading}
        </h2>
        {/* Client navigation keeps uncontrolled fields; the key resets them. */}
        <form key={jobsHref(firstPage)} className="grid gap-3 sm:grid-cols-2" method="get">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>{messages.jobs.search}</span>
            <Input
              name="q"
              type="search"
              maxLength={JOB_SEARCH_MAX_LENGTH}
              defaultValue={filters.q ?? ""}
            />
          </label>
          {filters.focus ? <input type="hidden" name="focus" value={filters.focus} /> : null}
          {filters.company ? <input type="hidden" name="company" value={filters.company} /> : null}
          {fields.map((field) => (
            <label key={field.name} className="flex flex-col gap-1 text-sm">
              <span>{messages.jobs[field.name]}</span>
              <Select name={field.name} defaultValue={filters[field.name] ?? ""}>
                <option value="">{messages.jobs.anyOption}</option>
                {field.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
          ))}
          <label className="flex flex-col gap-1 text-sm">
            <span>{messages.jobs.minimumScore}</span>
            <Input
              name="minimumScore"
              type="number"
              min={0}
              max={100}
              defaultValue={filters.minimumScore === undefined ? "" : String(filters.minimumScore)}
            />
          </label>
          <div className="flex items-end">
            <Button type="submit" variant="primary" className="w-full sm:w-auto">
              {messages.jobs.apply}
            </Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="job-results">
        <h2 id="job-results" className="sr-only">
          {messages.jobs.resultsHeading}
        </h2>
        {page <= pages ? (
          <>
            <p className="text-sm text-muted-foreground tabular-nums">
              {messages.jobs.resultCount(data.total, page, pages)}
            </p>
            {data.jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </>
        ) : (
          <EmptyState message={emptyText} action={emptyAction} {...jobsLink(emptyTarget)} />
        )}
      </section>

      {pages > 1 && page <= pages ? (
        <nav
          aria-label={messages.jobs.paginationLabel}
          className="flex justify-between gap-3 text-sm"
        >
          {page > 1 ? (
            <NavLink
              {...jobsLink({
                ...filters,
                page: page > 2 ? page - 1 : undefined,
              })}
            >
              {messages.jobs.previousPage}
            </NavLink>
          ) : null}
          {page < pages ? (
            <NavLink {...jobsLink({ ...filters, page: page + 1 })} className="ml-auto">
              {messages.jobs.nextPage}
            </NavLink>
          ) : null}
        </nav>
      ) : null}
    </>
  )
}

export const JobsHeading = () => {
  const { locale, messages } = useI18n()
  return (
    <header className="flex flex-col gap-2">
      <Link href={localizedPath(locale, "/")} className={`${TOUCH_LINK} text-sm`}>
        {messages.app.name}
      </Link>
      <PageTitle as="h1">{messages.jobs.title}</PageTitle>
      <p className="text-lg text-muted-foreground">{messages.jobs.subtitle}</p>
      <p className="text-muted-foreground">{messages.jobs.curation}</p>
      <Link href={localizedPath(locale, GUIDE_PATH)} className={TEXT_LINK}>
        {messages.navigation.guide}
      </Link>
    </header>
  )
}
