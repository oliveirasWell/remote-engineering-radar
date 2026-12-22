# SPEC-013 — Automated ingestion

## Goal

Connect source adapters to a scheduled GitHub Actions ingestion pipeline.

## Acceptance

- Scheduled workflow runs
- One failed source does not prevent other sources
- Duplicate execution is idempotent
- Database remains consistent
- Logs identify source failures
- Workflow / ingestion tests pass

## Source failures

- A source request gets three attempts. A 403 without rate-limit headers waits
  2 s and then 5 s. `Retry-After` and `X-RateLimit-Reset` take precedence, and
  a wait longer than 5 s ends the retries.
- One failed source does not fail the run. `pnpm ingest` prints a warning
  annotation, Sentry gets the error, and the quality step opens or comments on
  the `[warning] Ingest quality drop` issue without failing. Quality, metrics,
  and the scheduled digest still run.
- `pnpm ingest` exits 1 when more than one source fails, when no jobs were
  ingested, or when the run crashes (including a failed catalog save).
- A failed board inside a source is reported to Sentry and does not fail the run.
- Jobs already stored for a failed source stay active until they age out.

## Eval commands

```bash
pnpm test
pnpm check
pnpm ingest
```
