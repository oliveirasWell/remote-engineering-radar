import { mapWithConcurrency } from '@/lib/concurrency/map-with-concurrency';
import type { JobSource, NormalizedJob } from '../types';
import {
  discardResponse,
  fetchWithRetry,
  readJsonResponse,
} from '../fetch-json';
import { uniqueBySourceJobId } from '../unique-by-source-job-id';
import {
  HIMALAYAS_API_BASE_URL,
  HIMALAYAS_MAX_PAGES,
  HIMALAYAS_MAX_SEARCH_PAGES,
  HIMALAYAS_PAGE_SIZE,
  HIMALAYAS_SEARCH_API_URL,
  HIMALAYAS_SEARCH_QUERIES,
  HIMALAYAS_SOURCE_NAME,
} from './constants';
import { isSearchLaneJob } from './is-search-lane-job';
import {
  normalizeHimalayasJob,
  type HimalayasJobRecord,
  type HimalayasJobsPage,
} from './normalize-himalayas-job';

export type HimalayasAdapterOptions = {
  fetch?: typeof fetch;
  pageSize?: number;
  maxPages?: number;
  searchQueries?: readonly string[];
};

const isJobRecord = (value: unknown): value is HimalayasJobRecord =>
  Boolean(value && typeof value === 'object');

const buildJobsUrl = (pageSize: number, cursor: string | undefined): string => {
  const url = new URL(HIMALAYAS_API_BASE_URL);
  url.searchParams.set('limit', String(pageSize));
  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }
  return url.toString();
};

const buildSearchUrl = (query: string, page: number): string => {
  const url = new URL(HIMALAYAS_SEARCH_API_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('sort', 'recent');
  url.searchParams.set('page', String(page));
  return url.toString();
};

const fetchJobsPage = async (
  url: string,
  page: number,
  fetchImpl: typeof fetch,
): Promise<HimalayasJobsPage & { jobs: unknown[] }> => {
  const response = await fetchWithRetry(url, fetchImpl);

  if (!response.ok) {
    await discardResponse(response);
    throw new Error(
      `Himalayas request failed (page ${page}): ${response.status}`,
    );
  }

  const payload = await readJsonResponse<unknown>(response);
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray((payload as HimalayasJobsPage).jobs)
  ) {
    throw new Error(
      `Himalayas response has an unexpected shape (page ${page})`,
    );
  }

  return payload as HimalayasJobsPage & { jobs: unknown[] };
};

const normalizeRecords = (records: HimalayasJobRecord[]): NormalizedJob[] =>
  records.flatMap((record) => normalizeHimalayasJob(record) ?? []);

const fetchAllJobs = async (
  pageSize: number,
  maxPages: number,
  fetchImpl: typeof fetch,
  page = 1,
  cursor?: string,
): Promise<NormalizedJob[]> => {
  if (page > maxPages) {
    return [];
  }

  const payload = await fetchJobsPage(
    buildJobsUrl(pageSize, cursor),
    page,
    fetchImpl,
  );
  const records = payload.jobs.filter(isJobRecord);

  if (records.length === 0) {
    return [];
  }

  const jobs = normalizeRecords(records);

  const nextCursor =
    typeof payload.nextCursor === 'string' && payload.nextCursor.length > 0
      ? payload.nextCursor
      : undefined;
  if (!nextCursor) {
    return jobs;
  }

  return [
    ...jobs,
    ...(await fetchAllJobs(
      pageSize,
      maxPages,
      fetchImpl,
      page + 1,
      nextCursor,
    )),
  ];
};

/** Search only adds to the browse feed, so a failure keeps what was read. */
const searchJobs = async (
  query: string,
  fetchImpl: typeof fetch,
  page = 1,
): Promise<NormalizedJob[]> => {
  if (page > HIMALAYAS_MAX_SEARCH_PAGES) {
    return [];
  }

  try {
    const { jobs: records } = await fetchJobsPage(
      buildSearchUrl(query, page),
      page,
      fetchImpl,
    );
    const jobs = normalizeRecords(records.filter(isJobRecord)).filter(
      isSearchLaneJob,
    );
    return records.length < HIMALAYAS_PAGE_SIZE
      ? jobs
      : [...jobs, ...(await searchJobs(query, fetchImpl, page + 1))];
  } catch (error) {
    console.error(
      `Himalayas search "${query}" failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return [];
  }
};

const searchAllJobs = async (
  queries: readonly string[],
  fetchImpl: typeof fetch,
): Promise<NormalizedJob[]> => {
  const results = await mapWithConcurrency(queries, 1, (query) =>
    searchJobs(query, fetchImpl),
  );
  return results.flat();
};

export const createHimalayasAdapter = (
  options: HimalayasAdapterOptions = {},
): JobSource => {
  const fetchImpl = options.fetch ?? fetch;
  const pageSize = options.pageSize ?? HIMALAYAS_PAGE_SIZE;
  const maxPages = options.maxPages ?? HIMALAYAS_MAX_PAGES;
  const searchQueries = options.searchQueries ?? HIMALAYAS_SEARCH_QUERIES;

  return {
    name: HIMALAYAS_SOURCE_NAME,
    // This bounded discovery feed is not an authoritative site snapshot.
    fetchJobs: async () => ({
      jobs: uniqueBySourceJobId([
        ...(await fetchAllJobs(pageSize, maxPages, fetchImpl)),
        ...(await searchAllJobs(searchQueries, fetchImpl)),
      ]),
      complete: false,
    }),
  };
};
