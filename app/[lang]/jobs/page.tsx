import type { Metadata } from 'next';
import { cache, Suspense } from 'react';
import { ReportLoading } from '@/components/report/ReportLoading/ReportLoading';
import {
  getJobsPageData,
  searchJobsPageData,
} from '@/lib/report/get-jobs-page-data';
import { reportDatabaseConfigured } from '@/lib/report/report-database-configured';
import type { JobCountrySlug, JobFocusSlug } from '@/lib/jobs/constants';
import { routeLocale } from '@/lib/i18n/route-locale/route-locale';
import { searchMetadata } from '@/lib/seo/search-metadata/search-metadata';
import { JOBS_PAGE_LIMIT } from './constants';
import { parseJobFilters, type JobsSearchParams } from './parse-job-filters';
import { JobsHeading, JobsReport } from './jobs-presentation';

type JobsPageProps = {
  searchParams: Promise<JobsSearchParams>;
};

// Request memoization uses normalized primitives, outside the persistent reader.
const readJobs = cache(
  (
    technology: string | undefined,
    seniority: string | undefined,
    remote: string | undefined,
    country: JobCountrySlug | undefined,
    focus: JobFocusSlug | undefined,
    company: string | undefined,
    minimumScore: number | undefined,
    q: string | undefined,
    page: number | undefined,
  ) =>
    (q ? searchJobsPageData : getJobsPageData)({
      technology,
      seniority,
      remote,
      country,
      focus,
      company,
      minimumScore,
      q,
      page,
      limit: JOBS_PAGE_LIMIT,
    }),
);

const readResults = async (params: JobsSearchParams) => {
  const filters = parseJobFilters(params);
  if (!reportDatabaseConfigured()) {
    return { filters, data: { jobs: [], total: 0 } };
  }
  const data = await readJobs(
    filters.technology,
    filters.seniority,
    filters.remote,
    filters.country,
    filters.focus,
    filters.company,
    filters.minimumScore,
    filters.q,
    filters.page,
  );
  return { filters, data };
};

export const generateMetadata = async ({
  searchParams,
  params,
}: JobsPageProps & {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> => {
  const { filters } = await readResults(await searchParams);
  return searchMetadata(
    'jobs',
    '/jobs',
    {
      technology: filters.technology,
      seniority: filters.seniority,
      remote: filters.remote,
      country: filters.country,
      focus: filters.focus,
      company: filters.company,
      minimumScore: filters.minimumScore,
      q: filters.q,
      page: filters.page,
    },
    await routeLocale(params),
  );
};

const JobsResults = async ({ searchParams }: JobsPageProps) => {
  const { filters, data } = await readResults(await searchParams);
  return <JobsReport data={data} filters={filters} />;
};

const JobsPage = ({ searchParams }: JobsPageProps) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-6 py-16">
    <JobsHeading />
    <Suspense fallback={<ReportLoading report="jobs" />}>
      <JobsResults searchParams={searchParams} />
    </Suspense>
  </main>
);

export default JobsPage;
