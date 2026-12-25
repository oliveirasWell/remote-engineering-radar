import { cacheLife } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { createCompaniesRepository } from '@/lib/db/repositories/companies-repository';
import { createJobsRepository } from '@/lib/db/repositories/jobs-repository';
import type { Company } from '@/lib/companies/types';
import type { JobCard } from '@/lib/jobs/types';
import {
  DEFAULT_JOB_SORT,
  JOB_MAX_AGE_MS,
  REMOTE_POLICY_REMOTE,
  type JobCountrySlug,
  type JobFocusSlug,
} from '@/lib/jobs/constants';
import { isKeptWorkModel } from '@/lib/jobs/work-model/is-kept-work-model';
import { scoreJob } from '@/lib/scoring/score-job';
import { REPORT_CACHE_LIFE } from './constants';
import { logReportError } from './log-report-error';
import type {
  ReportJobCompany,
  ReportJobDetail,
  ReportJobListing,
} from './types';

export type JobFilters = {
  technology?: string;
  seniority?: string;
  remote?: string;
  country?: JobCountrySlug;
  focus?: JobFocusSlug;
  company?: string;
  minimumScore?: number;
  q?: string;
  page?: number;
  limit?: number;
};

export type JobsPageData = {
  jobs: ReportJobListing[];
  total: number;
};

export type JobDetailData = {
  job: ReportJobDetail | null;
};

const toReportCompany = ({
  id,
  name,
  slug,
  websiteUrl,
  logoUrl,
}: Company): ReportJobCompany => ({ id, name, slug, websiteUrl, logoUrl });

const toJobListing = (
  job: JobCard,
  company: Company | undefined,
): ReportJobListing => ({
  id: job.id,
  title: job.title,
  companyName: company?.name ?? null,
  company: company ? toReportCompany(company) : null,
  seniority: job.seniority,
  companyId: job.companyId,
  technologies: job.technologies,
  location: job.location,
  remotePolicy: job.remotePolicy,
  score: job.score,
  postedAt: job.postedAt,
  url: job.url,
  clickCount: job.clickCount,
});

/**
 * Uncached on purpose: free text has unbounded values, so a search must not
 * become a `use cache` key. Views without `q` go through `getJobsPageData`.
 */
export const searchJobsPageData = async (
  filters: JobFilters,
): Promise<JobsPageData> => {
  try {
    const db = getDb();
    const jobsRepository = createJobsRepository(db);
    const companiesRepository = createCompaniesRepository(db);

    const remotePolicy = filters.remote ?? REMOTE_POLICY_REMOTE;
    const { limit, page = 1 } = filters;
    const criteria = {
      query: filters.q,
      technology: filters.technology,
      seniority: filters.seniority,
      remotePolicy,
      country: filters.country,
      focus: filters.focus,
      company: filters.company,
      // The on-site penalty only ranks remote lists. A reader who picked a
      // hybrid or on-site filter sees those roles even below zero.
      minimumScore:
        filters.minimumScore ??
        (remotePolicy === REMOTE_POLICY_REMOTE ? 0 : undefined),
      maxAgeMs: JOB_MAX_AGE_MS,
    };
    const [jobs, total] = await Promise.all([
      jobsRepository.listActiveByScore({
        ...criteria,
        sort: DEFAULT_JOB_SORT,
        limit,
        offset: (page - 1) * (limit ?? 0),
      }),
      jobsRepository.countActive(criteria),
    ]);

    const companies = await companiesRepository.listByIds([
      ...new Set(jobs.map((job) => job.companyId)),
    ]);
    const companiesById = new Map(
      companies.map((company) => [company.id, company]),
    );

    return {
      jobs: jobs.map((job) =>
        toJobListing(job, companiesById.get(job.companyId)),
      ),
      total,
    };
  } catch (error) {
    logReportError('jobs', error);
    throw error;
  }
};

export const getJobsPageData = async (
  filters: Omit<JobFilters, 'q'> = {},
): Promise<JobsPageData> => {
  'use cache';
  cacheLife(REPORT_CACHE_LIFE);
  return searchJobsPageData(filters);
};

export const getJobDetailData = async (id: string): Promise<JobDetailData> => {
  'use cache';
  cacheLife(REPORT_CACHE_LIFE);

  try {
    const db = getDb();
    const jobsRepository = createJobsRepository(db);
    const companiesRepository = createCompaniesRepository(db);
    const job = await jobsRepository.findById(id);
    const now = new Date();
    const isRecent =
      job &&
      job.isActive &&
      isKeptWorkModel(job.remotePolicy, job.countries) &&
      now.getTime() - (job.postedAt ?? job.firstSeenAt).getTime() <=
        JOB_MAX_AGE_MS;

    if (!job || !isRecent) {
      return { job: null };
    }

    const company = await companiesRepository.findById(job.companyId);
    // The detail page quotes this description and scores from the same text.
    const scored = scoreJob({
      title: job.title,
      description: job.description ?? undefined,
      location: job.location ?? undefined,
      remotePolicy: job.remotePolicy ?? undefined,
      technologies: job.technologies,
      seniority: job.seniority ?? undefined,
    });

    return {
      job: {
        ...toJobListing(job, company ?? undefined),
        reasons: scored.reasons,
        description: job.description,
        source: job.source,
      },
    };
  } catch (error) {
    logReportError('job detail', error);
    throw error;
  }
};
