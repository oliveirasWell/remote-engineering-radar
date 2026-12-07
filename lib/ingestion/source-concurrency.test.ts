import { createTestDb } from '@/lib/db/test/create-test-db';
import { createJobsRepository } from '@/lib/db/repositories/jobs-repository';
import { ASHBY_SOURCE_NAME } from '@/lib/sources/ashby/constants';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import { HIMALAYAS_SOURCE_NAME } from '@/lib/sources/himalayas/constants';
import { JOBICY_SOURCE_NAME } from '@/lib/sources/jobicy/constants';
import { JOOBLE_SOURCE_NAME } from '@/lib/sources/jooble/constants';
import type { JobSource, NormalizedJob } from '@/lib/sources/types';
import { runIngestion } from './run-ingestion';

const SHARED_TITLE = 'Senior Frontend Engineer';
const SHARED_URL = 'https://example.com/jobs/same';
const COMPANY = {
  name: 'Acme Robotics',
  websiteUrl: 'https://acme.example',
};
const SOURCE_ERROR = 'ashby unavailable';

const job = (source: string, sourceJobId: string): NormalizedJob => ({
  source,
  sourceJobId,
  company: COMPANY,
  title: SHARED_TITLE,
  url: SHARED_URL,
  technologies: [],
  description: 'React TypeScript GraphQL Senior Remote LATAM',
  location: 'Remote LATAM',
  remotePolicy: 'remote',
});

const deferred = (): { promise: Promise<void>; resolve: () => void } => {
  const state: { resolve: () => void } = { resolve: () => {} };
  const promise = new Promise<void>((resolve) => {
    state.resolve = resolve;
  });
  return { promise, resolve: () => state.resolve() };
};

const waitUntil = async (ready: () => boolean): Promise<void> => {
  if (ready()) {
    return;
  }
  await new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
  await waitUntil(ready);
};

const racingSources = (
  slow: { promise: Promise<void> },
  fastFinished: { resolve: () => void },
  secondName: string,
  secondId: string,
): JobSource[] => [
  {
    name: GREENHOUSE_SOURCE_NAME,
    fetchJobs: async () => {
      await slow.promise;
      return { jobs: [job(GREENHOUSE_SOURCE_NAME, 'direct')], complete: true };
    },
  },
  {
    name: secondName,
    fetchJobs: async () => {
      fastFinished.resolve();
      return { jobs: [job(secondName, secondId)], complete: true };
    },
  },
];

describe('source concurrency', () => {
  it('keeps the earlier source when a later duplicate finishes first', async () => {
    const db = await createTestDb();
    const slow = deferred();
    const fastFinished = deferred();
    const pending = runIngestion({
      db,
      sources: racingSources(slow, fastFinished, ASHBY_SOURCE_NAME, 'second'),
      sourceConcurrency: 2,
    });
    await fastFinished.promise;
    slow.resolve();
    await pending;

    await expect(
      createJobsRepository(db).findBySourceJobId(
        GREENHOUSE_SOURCE_NAME,
        'direct',
      ),
    ).resolves.toMatchObject({ source: GREENHOUSE_SOURCE_NAME });
    await expect(
      createJobsRepository(db).findBySourceJobId(ASHBY_SOURCE_NAME, 'second'),
    ).resolves.toBeNull();
  });

  it('still prefers the earlier source when Himalayas finishes first', async () => {
    const db = await createTestDb();
    const slow = deferred();
    const fastFinished = deferred();
    const pending = runIngestion({
      db,
      sources: racingSources(
        slow,
        fastFinished,
        HIMALAYAS_SOURCE_NAME,
        'aggregator',
      ),
      sourceConcurrency: 2,
    });
    await fastFinished.promise;
    slow.resolve();
    await pending;

    await expect(
      createJobsRepository(db).findBySourceJobId(
        GREENHOUSE_SOURCE_NAME,
        'direct',
      ),
    ).resolves.toMatchObject({ title: SHARED_TITLE });
    await expect(
      createJobsRepository(db).findBySourceJobId(
        HIMALAYAS_SOURCE_NAME,
        'aggregator',
      ),
    ).resolves.toBeNull();
  });

  it('persists the healthy source when another source fails in parallel', async () => {
    const db = await createTestDb();
    const result = await runIngestion({
      db,
      sourceConcurrency: 2,
      sources: [
        {
          name: ASHBY_SOURCE_NAME,
          fetchJobs: async () => {
            throw new Error(SOURCE_ERROR);
          },
        },
        {
          name: GREENHOUSE_SOURCE_NAME,
          fetchJobs: async () => ({
            jobs: [job(GREENHOUSE_SOURCE_NAME, 'kept')],
            complete: true,
          }),
        },
      ],
    });

    expect(result.sources).toEqual([
      expect.objectContaining({
        name: ASHBY_SOURCE_NAME,
        error: SOURCE_ERROR,
      }),
      expect.objectContaining({
        name: GREENHOUSE_SOURCE_NAME,
        fetched: 1,
        persisted: 1,
      }),
    ]);
    expect(result.persistedJobs).toBe(1);
  });

  it('caps in-flight sources and keeps rate-limited sources to one', async () => {
    const db = await createTestDb();
    const release = deferred();
    const state = {
      inFlight: 0,
      maxInFlight: 0,
      rateInFlight: 0,
      maxRateInFlight: 0,
      started: 0,
    };
    const names = [
      GREENHOUSE_SOURCE_NAME,
      ASHBY_SOURCE_NAME,
      HIMALAYAS_SOURCE_NAME,
      JOBICY_SOURCE_NAME,
      JOOBLE_SOURCE_NAME,
    ];
    const sources: JobSource[] = names.map((name) => ({
      name,
      fetchJobs: async () => {
        const rateLimited =
          name === JOBICY_SOURCE_NAME || name === JOOBLE_SOURCE_NAME;
        state.started += 1;
        state.inFlight += 1;
        state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
        if (rateLimited) {
          state.rateInFlight += 1;
          state.maxRateInFlight = Math.max(
            state.maxRateInFlight,
            state.rateInFlight,
          );
        }
        await release.promise;
        state.inFlight -= 1;
        if (rateLimited) {
          state.rateInFlight -= 1;
        }
        return { jobs: [], complete: true };
      },
    }));

    const pending = runIngestion({ db, sources, sourceConcurrency: 3 });
    await waitUntil(() => state.started >= 3);
    expect(state.started).toBe(3);
    expect(state.maxInFlight).toBe(3);
    release.resolve();
    await pending;
    expect(state.maxInFlight).toBe(3);
    expect(state.maxRateInFlight).toBe(1);
  });
});
