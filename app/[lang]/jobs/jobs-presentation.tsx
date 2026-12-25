'use client';

import { useI18n } from '@/components/i18n/I18nProvider/I18nProvider';
import { localizedPath } from '@/lib/i18n/localized-path/localized-path';
import { JobCard } from '@/components/report/JobCard/JobCard';
import { Button, PageTitle } from '@oliveiraswell/ds';
import type { JobFilters, JobsPageData } from '@/lib/report/get-jobs-page-data';
import { TECHNOLOGY_NAMES } from '@/lib/classification/constants';
import {
  JOB_FOCUS_FILTER_OPTIONS,
  type JobFocusSlug,
} from '@/lib/jobs/constants';
import { GUIDE_PATH } from '@/lib/seo/constants';
import { singleIndexableFilter } from '@/lib/seo/indexable-filter/indexable-filter';
import Link from 'next/link';
import {
  JOB_SEARCH_MAX_LENGTH,
  JOBS_MAX_PAGE,
  JOBS_PAGE_LIMIT,
} from './constants';

const CHIP_BASE = 'inline-flex min-h-[44px] items-center';
const ACTIVE_CHIP = `${CHIP_BASE} font-semibold text-foreground shadow-[inset_0_-2px_0_var(--primary)]`;
const TEXT_LINK = 'text-muted-foreground underline underline-offset-2';
const INACTIVE_CHIP = `${CHIP_BASE} ${TEXT_LINK}`;

const jobsHref = (filters: JobFilters) => {
  const entries: Array<[string, string | number | undefined]> = [
    ['technology', filters.technology],
    ['seniority', filters.seniority],
    ['remote', filters.remote],
    ['country', filters.country],
    ['minimumScore', filters.minimumScore],
    ['company', filters.company],
    ['focus', filters.focus],
    ['q', filters.q],
    ['page', filters.page],
  ];
  const params = new URLSearchParams(
    entries
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [name, String(value)]),
  );
  const query = params.toString();
  return query ? `/jobs?${query}` : '/jobs';
};

/**
 * Track switching keeps the filters and search already applied, so a country
 * or seniority choice survives moving between focus areas. The page resets.
 */
const focusFilters = (
  filters: JobFilters,
  focus: JobFocusSlug | undefined,
): JobFilters => ({ ...filters, focus, page: undefined });

/**
 * Crawlers may walk the views that can be indexed, page by page. Any other
 * combination is always noindex, so following it only costs requests.
 */
const crawlRel = (filters: JobFilters) => {
  const view = { ...filters, limit: undefined, page: undefined };
  return jobsHref(view) === '/jobs' || singleIndexableFilter(view)
    ? undefined
    : 'nofollow';
};

const EmptyState = ({
  text,
  action,
  href,
  rel,
}: {
  text: string;
  action: string;
  href: string;
  rel?: string;
}) => (
  <div className="flex flex-col items-start text-sm text-muted-foreground">
    <p>{text}</p>
    <Link href={href} rel={rel} className={INACTIVE_CHIP}>
      {action}
    </Link>
  </div>
);

export const JobsReport = ({
  data,
  filters,
  hasError,
}: {
  data: JobsPageData;
  filters: JobFilters;
  hasError?: boolean;
}) => {
  const { locale, messages } = useI18n();
  const fields = [
    {
      name: 'technology',
      options: TECHNOLOGY_NAMES.map((value) => [value, value]),
    },
    { name: 'seniority', options: Object.entries(messages.seniority) },
    { name: 'remote', options: Object.entries(messages.remote) },
    { name: 'country', options: Object.entries(messages.countries) },
  ] as const;
  const { page = 1 } = filters;
  const pages = Math.min(
    Math.ceil(data.total / JOBS_PAGE_LIMIT),
    JOBS_MAX_PAGE,
  );
  const firstPage = { ...filters, page: undefined };
  const jobsLink = (target: JobFilters) => ({
    href: localizedPath(locale, jobsHref(target)),
    rel: crawlRel(target),
  });

  return (
    <>
      {hasError ? (
        <p className="text-sm text-destructive" role="alert">
          {messages.report.error}
        </p>
      ) : null}

      <nav
        aria-label={messages.jobs.focusLabel}
        className="flex flex-wrap gap-3 text-sm"
      >
        <Link
          {...jobsLink(focusFilters(filters, undefined))}
          className={filters.focus ? INACTIVE_CHIP : ACTIVE_CHIP}
        >
          {messages.jobs.focusAll}
        </Link>
        {JOB_FOCUS_FILTER_OPTIONS.map((option) => (
          <Link
            key={option.slug}
            {...jobsLink(focusFilters(filters, option.slug))}
            className={
              filters.focus === option.slug ? ACTIVE_CHIP : INACTIVE_CHIP
            }
          >
            {messages.focus[option.slug]}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="job-filters">
        <h2 id="job-filters" className="sr-only">
          {messages.jobs.filtersHeading}
        </h2>
        {/* Client navigation keeps uncontrolled fields; the key resets them. */}
        <form
          key={jobsHref(firstPage)}
          className="grid gap-3 sm:grid-cols-2"
          method="get"
        >
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span>{messages.jobs.search}</span>
            <input
              name="q"
              type="search"
              maxLength={JOB_SEARCH_MAX_LENGTH}
              defaultValue={filters.q ?? ''}
              className="rounded border border-border bg-card px-3 py-2"
            />
          </label>
          {filters.focus ? (
            <input type="hidden" name="focus" value={filters.focus} />
          ) : null}
          {filters.company ? (
            <input type="hidden" name="company" value={filters.company} />
          ) : null}
          {fields.map((field) => (
            <label key={field.name} className="flex flex-col gap-1 text-sm">
              <span>{messages.jobs[field.name]}</span>
              <select
                name={field.name}
                defaultValue={filters[field.name] ?? ''}
                className="rounded border border-border bg-card px-3 py-2 disabled:opacity-50"
              >
                <option value="">{messages.jobs.anyOption}</option>
                {field.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="flex flex-col gap-1 text-sm">
            <span>{messages.jobs.minimumScore}</span>
            <input
              name="minimumScore"
              type="number"
              min={0}
              max={100}
              defaultValue={
                filters.minimumScore === undefined
                  ? ''
                  : String(filters.minimumScore)
              }
              className="rounded border border-border bg-card px-3 py-2 disabled:opacity-50"
            />
          </label>
          <div className="flex items-end">
            <Button type="submit" variant="primary">
              {messages.jobs.apply}
            </Button>
          </div>
        </form>
      </section>

      <section>
        {data.total === 0 ? (
          <EmptyState
            text={messages.jobs.empty}
            action={messages.jobs.clearFilters}
            {...jobsLink({})}
          />
        ) : null}
        {data.total > 0 && page > pages ? (
          <EmptyState
            text={messages.jobs.emptyPage}
            action={messages.jobs.firstPage}
            {...jobsLink(firstPage)}
          />
        ) : null}
        {page <= pages ? (
          <>
            <p className="text-sm text-muted-foreground">
              {messages.jobs.resultCount(data.total, page, pages)}
            </p>
            {data.jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </>
        ) : null}
      </section>

      {pages > 1 && page <= pages ? (
        <nav
          aria-label={messages.jobs.paginationLabel}
          className="flex justify-between gap-3 text-sm"
        >
          {page > 1 ? (
            <Link
              {...jobsLink({
                ...filters,
                page: page > 2 ? page - 1 : undefined,
              })}
              className={INACTIVE_CHIP}
            >
              {messages.jobs.previousPage}
            </Link>
          ) : null}
          {page < pages ? (
            <Link
              {...jobsLink({ ...filters, page: page + 1 })}
              className={`${INACTIVE_CHIP} ml-auto`}
            >
              {messages.jobs.nextPage}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </>
  );
};

export const JobsHeading = () => {
  const { locale, messages } = useI18n();
  return (
    <header className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">
        <Link
          href={localizedPath(locale, '/')}
          className="text-muted-foreground underline underline-offset-2"
        >
          {messages.app.name}
        </Link>
      </p>
      <PageTitle as="h1">{messages.jobs.title}</PageTitle>
      <p className="text-lg text-muted-foreground">{messages.jobs.subtitle}</p>
      <p className="text-muted-foreground">{messages.jobs.curation}</p>
      <Link
        href={localizedPath(locale, GUIDE_PATH)}
        className="text-muted-foreground underline underline-offset-2"
      >
        {messages.navigation.guide}
      </Link>
    </header>
  );
};
