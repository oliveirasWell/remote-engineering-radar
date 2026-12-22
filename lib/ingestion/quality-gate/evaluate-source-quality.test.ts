import { ASHBY_SOURCE_NAME } from '@/lib/sources/ashby/constants';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import { LEVER_SOURCE_NAME } from '@/lib/sources/lever/constants';
import {
  INGEST_QUALITY_ELIGIBLE_DROP_RATIO,
  INGEST_QUALITY_ELIGIBLE_DROP_RATIO_ENV,
  INGEST_QUALITY_LOOKBACK_DAYS,
  INGEST_QUALITY_LOOKBACK_DAYS_ENV,
  INGEST_QUALITY_MIN_RUNS,
  INGEST_QUALITY_MIN_RUNS_ENV,
  QUALITY_DROP_ELIGIBLE,
  QUALITY_DROP_FETCHED,
  QUALITY_DROP_PERSISTED,
  readIngestQualityOptions,
} from './constants';
import {
  evaluateIngestQuality,
  evaluateSourceQuality,
  type SourceQualitySample,
} from './evaluate-source-quality';

const HEALTHY_FETCHED = 100;
const HEALTHY_ELIGIBLE = 80;
const HEALTHY_PERSISTED = 40;

const healthyHistory = (
  source: string,
  count = INGEST_QUALITY_MIN_RUNS,
): SourceQualitySample[] =>
  Array.from({ length: count }, () => ({
    source,
    fetched: HEALTHY_FETCHED,
    eligible: HEALTHY_ELIGIBLE,
    persisted: HEALTHY_PERSISTED,
    error: null,
  }));

const current = (
  overrides: Partial<SourceQualitySample> & Pick<SourceQualitySample, 'source'>,
): SourceQualitySample => ({
  fetched: HEALTHY_FETCHED,
  eligible: HEALTHY_ELIGIBLE,
  persisted: HEALTHY_PERSISTED,
  error: null,
  ...overrides,
});

const options = {
  minRuns: INGEST_QUALITY_MIN_RUNS,
  eligibleDropRatio: INGEST_QUALITY_ELIGIBLE_DROP_RATIO,
};

describe('readIngestQualityOptions', () => {
  it('uses the defaults when the environment is empty or invalid', () => {
    expect(readIngestQualityOptions({})).toEqual({
      lookbackDays: INGEST_QUALITY_LOOKBACK_DAYS,
      minRuns: INGEST_QUALITY_MIN_RUNS,
      eligibleDropRatio: INGEST_QUALITY_ELIGIBLE_DROP_RATIO,
    });
    expect(
      readIngestQualityOptions({
        [INGEST_QUALITY_LOOKBACK_DAYS_ENV]: '0',
        [INGEST_QUALITY_MIN_RUNS_ENV]: 'nope',
        [INGEST_QUALITY_ELIGIBLE_DROP_RATIO_ENV]: '2',
      }),
    ).toEqual({
      lookbackDays: INGEST_QUALITY_LOOKBACK_DAYS,
      minRuns: INGEST_QUALITY_MIN_RUNS,
      eligibleDropRatio: INGEST_QUALITY_ELIGIBLE_DROP_RATIO,
    });
  });

  it('reads positive overrides', () => {
    expect(
      readIngestQualityOptions({
        [INGEST_QUALITY_LOOKBACK_DAYS_ENV]: '14',
        [INGEST_QUALITY_MIN_RUNS_ENV]: '5',
        [INGEST_QUALITY_ELIGIBLE_DROP_RATIO_ENV]: '0.5',
      }),
    ).toEqual({ lookbackDays: 14, minRuns: 5, eligibleDropRatio: 0.5 });
  });
});

describe('evaluateIngestQuality', () => {
  const failed = current({
    source: GREENHOUSE_SOURCE_NAME,
    fetched: 0,
    eligible: 0,
    persisted: 0,
    error: 'Greenhouse request failed: 403',
  });

  it.each([
    { scenario: 'a healthy history', history: healthyHistory(failed.source) },
    { scenario: 'no history', history: [] },
  ])(
    'separates a failed source with $scenario from quality drops',
    ({ history }) => {
      expect(evaluateIngestQuality([failed], history, options)).toEqual({
        alerts: [],
        failedSources: [failed],
      });
    },
  );

  it('still flags a drop in a source that did not fail', () => {
    const { alerts, failedSources } = evaluateIngestQuality(
      [failed, current({ source: ASHBY_SOURCE_NAME, fetched: 0 })],
      [...healthyHistory(failed.source), ...healthyHistory(ASHBY_SOURCE_NAME)],
      options,
    );

    expect(alerts.map(({ source }) => source)).toEqual([ASHBY_SOURCE_NAME]);
    expect(failedSources).toEqual([failed]);
  });
});

describe('evaluateSourceQuality', () => {
  it('ignores a source with fewer than the minimum successful runs', () => {
    const alerts = evaluateSourceQuality(
      [current({ source: GREENHOUSE_SOURCE_NAME, fetched: 0, persisted: 0 })],
      healthyHistory(GREENHOUSE_SOURCE_NAME, INGEST_QUALITY_MIN_RUNS - 1),
      options,
    );

    expect(alerts).toEqual([]);
  });

  it('ignores failed history rows when deciding the source was healthy', () => {
    const failed = healthyHistory(GREENHOUSE_SOURCE_NAME).map((sample) => ({
      ...sample,
      fetched: 0,
      persisted: 0,
      error: 'timeout',
    }));
    const alerts = evaluateSourceQuality(
      [
        current({
          source: GREENHOUSE_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
        }),
      ],
      [...failed, ...healthyHistory(GREENHOUSE_SOURCE_NAME, 2)],
      options,
    );

    expect(alerts).toEqual([]);
  });

  it('does not flag a source whose history never persisted jobs', () => {
    const alerts = evaluateSourceQuality(
      [
        current({
          source: LEVER_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
        }),
      ],
      healthyHistory(LEVER_SOURCE_NAME).map((sample) => ({
        ...sample,
        persisted: 0,
      })),
      options,
    );

    expect(alerts).toEqual([]);
  });

  it('flags a healthy source that fetched or persisted nothing', () => {
    const alerts = evaluateSourceQuality(
      [
        current({
          source: GREENHOUSE_SOURCE_NAME,
          fetched: 0,
          eligible: HEALTHY_ELIGIBLE,
          persisted: HEALTHY_PERSISTED,
          error: 'board list empty',
        }),
      ],
      healthyHistory(GREENHOUSE_SOURCE_NAME),
      options,
    );

    expect(alerts).toEqual([
      expect.objectContaining({
        source: GREENHOUSE_SOURCE_NAME,
        reasons: [QUALITY_DROP_FETCHED],
      }),
    ]);
  });

  it('flags a drop strictly greater than the eligible ratio and not the ratio itself', () => {
    const exactly = evaluateSourceQuality(
      [current({ source: ASHBY_SOURCE_NAME, eligible: 24 })],
      healthyHistory(ASHBY_SOURCE_NAME),
      options,
    );
    const beyond = evaluateSourceQuality(
      [current({ source: ASHBY_SOURCE_NAME, eligible: 23 })],
      healthyHistory(ASHBY_SOURCE_NAME),
      options,
    );

    // 80 * (1 - 0.7) = 24. A count of 24 is exactly 70% below, not more.
    expect(exactly).toEqual([]);
    expect(beyond).toEqual([
      expect.objectContaining({
        source: ASHBY_SOURCE_NAME,
        reasons: [QUALITY_DROP_ELIGIBLE],
        eligible: 23,
        eligibleAverage: HEALTHY_ELIGIBLE,
      }),
    ]);
  });

  it('reports every reason that fired, ordered by source', () => {
    const alerts = evaluateSourceQuality(
      [
        current({
          source: GREENHOUSE_SOURCE_NAME,
          fetched: 0,
          eligible: 0,
          persisted: 0,
        }),
        current({ source: ASHBY_SOURCE_NAME }),
      ],
      [
        ...healthyHistory(GREENHOUSE_SOURCE_NAME),
        ...healthyHistory(ASHBY_SOURCE_NAME),
      ],
      options,
    );

    expect(alerts.map((alert) => alert.source)).toEqual([
      GREENHOUSE_SOURCE_NAME,
    ]);
    expect(alerts[0]?.reasons).toEqual([
      QUALITY_DROP_FETCHED,
      QUALITY_DROP_PERSISTED,
      QUALITY_DROP_ELIGIBLE,
    ]);
  });
});
