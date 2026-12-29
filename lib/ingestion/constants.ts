export const INGESTION_TRANSACTION_TIMEOUT_MS = 600_000

export const LEGACY_GEOGRAPHY_COUNTRIES_CUTOFF = new Date("2026-09-22T03:40:30Z")

export const LEGACY_GEOGRAPHY_COUNTRIES = [
  "brazil",
  "worldwide",
  "united-states",
  "canada",
] as const

export const INGEST_CLEANUP_DRY_RUN_ENV = "INGEST_CLEANUP_DRY_RUN"

export const CLEANUP_BATCH_SIZE = 1_000

export const CLEANUP_MAX_ACTIVE_SHARE = 0.9

export const CLEANUP_GUARD_MIN_ACTIVE_JOBS = 100
