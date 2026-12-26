import { asFetch, jsonResponse } from '@/test/http';

import malformedPage from './fixtures/jobs-malformed.json';
import page1 from './fixtures/jobs-page-1.json';
import page2 from './fixtures/jobs-page-2.json';
import searchPage from './fixtures/search-page.json';
import {
  HIMALAYAS_MAX_SEARCH_PAGES,
  HIMALAYAS_PAGE_SIZE,
  HIMALAYAS_SEARCH_API_URL,
  HIMALAYAS_SEARCH_QUERIES,
  HIMALAYAS_SOURCE_NAME,
  HIMALAYAS_UNRESTRICTED_COUNTRIES,
} from './constants';
import { createHimalayasAdapter } from './himalayas-adapter';
import { normalizeHimalayasJob } from './normalize-himalayas-job';

const [doordashJob, deeterJob] = page1.jobs;
const [trueMlJob] = page2.jobs;

describe('normalizeHimalayasJob', () => {
  it('normalizes a remote job with a location restriction', () => {
    const job = normalizeHimalayasJob(doordashJob);

    expect(job).toEqual({
      source: HIMALAYAS_SOURCE_NAME,
      sourceJobId: doordashJob.guid,
      company: { name: doordashJob.companyName },
      title: doordashJob.title,
      url: doordashJob.applicationLink,
      location: 'United States',
      remotePolicy: 'remote',
      description:
        "About the Team Global Cyber Defense & Detection builds the industry's most scalable delivery network.",
      technologies: [],
      countries: ['United States'],
      seniority: 'Senior',
      postedAt: new Date(doordashJob.pubDate * 1000),
    });
  });

  it('joins multiple location restrictions', () => {
    expect(normalizeHimalayasJob(trueMlJob)).toMatchObject({
      location: 'Costa Rica, Dominican Republic, Mexico',
      countries: trueMlJob.locationRestrictions,
      seniority: 'Entry-level',
    });
  });

  it('marks an unrestricted job as open worldwide', () => {
    expect(normalizeHimalayasJob(deeterJob)).toMatchObject({
      location: 'Remote',
      countries: HIMALAYAS_UNRESTRICTED_COUNTRIES,
    });
  });

  it('discards records missing required fields or with an insecure link', () => {
    for (const record of malformedPage.jobs) {
      expect(normalizeHimalayasJob(record)).toBeNull();
    }
  });
});

describe('createHimalayasAdapter', () => {
  it('follows the cursor until the last page', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      jsonResponse(String(input).includes('cursor=') ? page2 : page1),
    );
    const adapter = createHimalayasAdapter({
      fetch: asFetch(fetchMock),
      searchQueries: [],
    });

    const { jobs, complete } = await adapter.fetchJobs();

    expect(complete).toBe(false);
    expect(adapter.name).toBe(HIMALAYAS_SOURCE_NAME);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      `cursor=${page1.nextCursor}`,
    );
    expect(jobs.map((job) => job.sourceJobId)).toEqual([
      doordashJob.guid,
      deeterJob.guid,
      trueMlJob.guid,
    ]);
  });

  it('marks a capped cursor feed incomplete', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(page1));
    const adapter = createHimalayasAdapter({
      fetch: asFetch(fetchMock),
      maxPages: 1,
      searchQueries: [],
    });

    const result = await adapter.fetchJobs();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ complete: false });
    expect(result.jobs).toHaveLength(page1.jobs.length);
  });

  it('drops malformed records without failing the run', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(malformedPage));
    const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

    await expect(adapter.fetchJobs()).resolves.toEqual({
      jobs: [],
      complete: false,
    });
  });

  it('throws when the response is not ok', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 500));
    const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

    await expect(adapter.fetchJobs()).rejects.toThrow(/500/);
  });

  it('throws when the payload has an unexpected shape', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ jobs: null }));
    const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

    await expect(adapter.fetchJobs()).rejects.toThrow(/shape/);
  });

  describe('search', () => {
    const [forwardDeployedJob, aiJob] = searchPage.jobs;
    const browsedIds = page2.jobs.map((job) => job.guid);
    const isSearch = (input: RequestInfo | URL) =>
      String(input).startsWith(HIMALAYAS_SEARCH_API_URL);
    const fullPage = {
      jobs: Array.from({ length: HIMALAYAS_PAGE_SIZE }, () => aiJob),
    };
    const fetchWithSearch = (search: (url: URL) => Response) =>
      vi.fn(async (input: RequestInfo | URL) =>
        isSearch(input) ? search(new URL(String(input))) : jsonResponse(page2),
      );

    it('adds only AI and forward deployed results, once each', async () => {
      const fetchMock = fetchWithSearch(() =>
        jsonResponse({ jobs: [...searchPage.jobs, ...page2.jobs] }),
      );
      const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

      const { jobs } = await adapter.fetchJobs();

      expect(jobs.map((job) => job.sourceJobId)).toEqual([
        ...browsedIds,
        forwardDeployedJob.guid,
        aiJob.guid,
      ]);
    });

    it('asks for recent results and stops each query on a short page', async () => {
      const fetchMock = fetchWithSearch(() => jsonResponse(searchPage));
      const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

      await adapter.fetchJobs();

      const searches = fetchMock.mock.calls
        .map(([input]) => input)
        .filter(isSearch)
        .map((input) =>
          Object.fromEntries(new URL(String(input)).searchParams),
        );
      expect(searches).toEqual(
        HIMALAYAS_SEARCH_QUERIES.map((q) => ({ q, sort: 'recent', page: '1' })),
      );
    });

    it('sends one request at a time', async () => {
      const inFlight = { now: 0, peak: 0 };
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        inFlight.now += 1;
        inFlight.peak = Math.max(inFlight.peak, inFlight.now);
        await new Promise((resolve) => setTimeout(resolve, 0));
        inFlight.now -= 1;
        return jsonResponse(isSearch(input) ? searchPage : page2);
      });

      await createHimalayasAdapter({ fetch: asFetch(fetchMock) }).fetchJobs();

      expect(inFlight.peak).toBe(1);
    });

    it('caps the pages read per query', async () => {
      const fetchMock = fetchWithSearch(() => jsonResponse(fullPage));
      const adapter = createHimalayasAdapter({
        fetch: asFetch(fetchMock),
        searchQueries: HIMALAYAS_SEARCH_QUERIES.slice(0, 1),
      });

      await adapter.fetchJobs();

      expect(
        fetchMock.mock.calls.filter(([input]) => isSearch(input)),
      ).toHaveLength(HIMALAYAS_MAX_SEARCH_PAGES);
    });

    it('keeps the browse feed and the other queries when one query fails', async () => {
      const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const [failingQuery] = HIMALAYAS_SEARCH_QUERIES;
      const fetchMock = fetchWithSearch((url) =>
        url.searchParams.get('q') === failingQuery
          ? jsonResponse({}, 400)
          : jsonResponse(searchPage),
      );
      const adapter = createHimalayasAdapter({ fetch: asFetch(fetchMock) });

      const { jobs } = await adapter.fetchJobs();

      expect(jobs.map((job) => job.sourceJobId)).toEqual([
        ...browsedIds,
        forwardDeployedJob.guid,
        aiJob.guid,
      ]);
      expect(logError).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining(failingQuery),
      );
      logError.mockRestore();
    });
  });
});
