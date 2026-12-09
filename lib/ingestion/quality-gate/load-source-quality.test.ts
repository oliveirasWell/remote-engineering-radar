import { createIngestionRunsRepository } from '@/lib/db/repositories/ingestion-runs-repository';
import { createTestDb } from '@/lib/db/test/create-test-db';
import { ASHBY_SOURCE_NAME } from '@/lib/sources/ashby/constants';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import { HACKER_NEWS_SOURCE_NAME } from '@/lib/sources/hackernews/constants';
import { LEVER_SOURCE_NAME } from '@/lib/sources/lever/constants';
import {
  INGEST_QUALITY_LOOKBACK_DAYS,
  INGEST_QUALITY_MIN_RUNS,
  QUALITY_DROP_ELIGIBLE,
  QUALITY_DROP_FETCHED,
  QUALITY_DROP_PERSISTED,
} from './constants';
import { evaluateSourceQuality } from './evaluate-source-quality';
import { loadLatestSourceQuality } from './load-source-quality';

const DAY_MS = 86_400_000;
const LATEST_AT = new Date('2026-12-07T11:00:00.000Z');
const HEALTHY_FETCHED = 100;
const HEALTHY_ELIGIBLE = 50;
const HEALTHY_PERSISTED = 40;

const healthySource = (source: string) => ({
  source,
  fetched: HEALTHY_FETCHED,
  eligible: HEALTHY_ELIGIBLE,
  persisted: HEALTHY_PERSISTED,
  newJobs: 1,
});

describe('loadLatestSourceQuality', () => {
  it('returns null when no ingest has been recorded', async () => {
    const db = await createTestDb();

    await expect(
      loadLatestSourceQuality(db, INGEST_QUALITY_LOOKBACK_DAYS),
    ).resolves.toBeNull();
  });

  it('compares the latest run with successful runs inside the lookback only', async () => {
    const db = await createTestDb();
    const runs = createIngestionRunsRepository(db);
    const inside = Array.from(
      { length: INGEST_QUALITY_MIN_RUNS },
      (_, index) => new Date(LATEST_AT.getTime() - (index + 1) * DAY_MS),
    );

    for (const completedAt of inside) {
      await runs.record({
        completedAt,
        persistedJobs: HEALTHY_PERSISTED,
        companiesUpdated: 1,
        sources: [
          healthySource(GREENHOUSE_SOURCE_NAME),
          healthySource(ASHBY_SOURCE_NAME),
          { ...healthySource(LEVER_SOURCE_NAME), persisted: 0 },
          healthySource(HACKER_NEWS_SOURCE_NAME),
        ],
      });
    }
    await runs.record({
      completedAt: new Date(
        LATEST_AT.getTime() - (INGEST_QUALITY_LOOKBACK_DAYS + 1) * DAY_MS,
      ),
      persistedJobs: 1,
      companiesUpdated: 1,
      sources: [
        {
          ...healthySource(GREENHOUSE_SOURCE_NAME),
          fetched: 10_000,
          eligible: 10_000,
          persisted: 10_000,
        },
      ],
    });
    await runs.record({
      completedAt: LATEST_AT,
      persistedJobs: 0,
      companiesUpdated: 0,
      sources: [
        {
          source: GREENHOUSE_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
          newJobs: 0,
        },
        {
          source: ASHBY_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
          newJobs: 0,
          error: 'ashby unavailable',
        },
        {
          source: LEVER_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
          newJobs: 0,
        },
        healthySource(HACKER_NEWS_SOURCE_NAME),
      ],
    });

    const loaded = await loadLatestSourceQuality(
      db,
      INGEST_QUALITY_LOOKBACK_DAYS,
    );
    const alerts = evaluateSourceQuality(loaded!.current, loaded!.history, {
      minRuns: INGEST_QUALITY_MIN_RUNS,
      eligibleDropRatio: 0.7,
    });

    expect(alerts).toEqual([
      expect.objectContaining({
        source: ASHBY_SOURCE_NAME,
        reasons: [
          QUALITY_DROP_FETCHED,
          QUALITY_DROP_PERSISTED,
          QUALITY_DROP_ELIGIBLE,
        ],
        fetchedAverage: HEALTHY_FETCHED,
      }),
      expect.objectContaining({
        source: GREENHOUSE_SOURCE_NAME,
        reasons: [
          QUALITY_DROP_FETCHED,
          QUALITY_DROP_PERSISTED,
          QUALITY_DROP_ELIGIBLE,
        ],
        fetchedAverage: HEALTHY_FETCHED,
      }),
    ]);
  });
});
