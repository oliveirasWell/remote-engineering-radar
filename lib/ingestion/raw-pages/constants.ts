export const INGEST_RAW_RETENTION_DAYS = 30;
export const INGEST_RAW_RETENTION_DAYS_ENV = 'INGEST_RAW_RETENTION_DAYS';

const DAY_MS = 86_400_000;

export const readRawRetentionDays = (
  env: Record<string, string | undefined>,
): number => {
  const value = env[INGEST_RAW_RETENTION_DAYS_ENV];
  if (value === undefined || value.trim() === '') {
    return INGEST_RAW_RETENTION_DAYS;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? parsed
    : INGEST_RAW_RETENTION_DAYS;
};

export const rawRetentionCutoff = (now: Date, retentionDays: number): Date =>
  new Date(now.getTime() - retentionDays * DAY_MS);

export const INGEST_KEEP_RAW_PAGES_ENV = 'INGEST_KEEP_RAW_PAGES';

export const readKeepRawPages = (
  env: Record<string, string | undefined>,
): boolean => env[INGEST_KEEP_RAW_PAGES_ENV]?.trim().toLowerCase() === 'true';
