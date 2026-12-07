export const INGEST_QUALITY_LOOKBACK_DAYS = 7;
export const INGEST_QUALITY_MIN_RUNS = 3;
export const INGEST_QUALITY_ELIGIBLE_DROP_RATIO = 0.7;

export const INGEST_QUALITY_LOOKBACK_DAYS_ENV = 'INGEST_QUALITY_LOOKBACK_DAYS';
export const INGEST_QUALITY_MIN_RUNS_ENV = 'INGEST_QUALITY_MIN_RUNS';
export const INGEST_QUALITY_ELIGIBLE_DROP_RATIO_ENV =
  'INGEST_QUALITY_ELIGIBLE_DROP_RATIO';

export const QUALITY_DROP_FETCHED = 'fetched';
export const QUALITY_DROP_PERSISTED = 'persisted';
export const QUALITY_DROP_ELIGIBLE = 'eligible';

export const QUALITY_DROP_REASONS = [
  QUALITY_DROP_FETCHED,
  QUALITY_DROP_PERSISTED,
  QUALITY_DROP_ELIGIBLE,
] as const;

export type QualityDropReason = (typeof QUALITY_DROP_REASONS)[number];

const DAY_MS = 86_400_000;

const readPositiveInt = (
  value: string | undefined,
  fallback: number,
): number => {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const readRatio = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 1
    ? parsed
    : fallback;
};

export type IngestQualityOptions = {
  lookbackDays: number;
  minRuns: number;
  eligibleDropRatio: number;
};

export const readIngestQualityOptions = (
  env: Record<string, string | undefined>,
): IngestQualityOptions => ({
  lookbackDays: readPositiveInt(
    env[INGEST_QUALITY_LOOKBACK_DAYS_ENV],
    INGEST_QUALITY_LOOKBACK_DAYS,
  ),
  minRuns: readPositiveInt(
    env[INGEST_QUALITY_MIN_RUNS_ENV],
    INGEST_QUALITY_MIN_RUNS,
  ),
  eligibleDropRatio: readRatio(
    env[INGEST_QUALITY_ELIGIBLE_DROP_RATIO_ENV],
    INGEST_QUALITY_ELIGIBLE_DROP_RATIO,
  ),
});

export const qualityLookbackStart = (
  completedAt: Date,
  lookbackDays: number,
): Date => new Date(completedAt.getTime() - lookbackDays * DAY_MS);
