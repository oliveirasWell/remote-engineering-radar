export const INGEST_SOURCE_CONCURRENCY = 4;
export const INGEST_BOARD_CONCURRENCY = 5;
export const INGEST_SOURCE_CONCURRENCY_ENV = 'INGEST_SOURCE_CONCURRENCY';
export const INGEST_BOARD_CONCURRENCY_ENV = 'INGEST_BOARD_CONCURRENCY';

export const readConcurrencyLimit = (
  value: string | undefined,
  fallback: number,
): number => {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};
