# Bronze pages for ingest replay

## Problem

Ingest stores normalized jobs and per-source counts. When a normalizer
changes, there is no way to see what the same upstream pages would produce,
because the raw responses are discarded.

## Behavior

- Each response whose body the adapters read is appended to `ingest_raw_pages`
  (`id`, `run_id`, `source`, `board`, `url`, `http_status`, `fetched_at`,
  `body`). `board` is null when the request is not for one ATS board.
  `run_id` matches the ingestion run and has no foreign key, so a missing run
  row cannot block the write.
- Capture rides an async context around `fetch`. Adapters do not take a new
  collector argument. Greenhouse, Ashby, and Lever set `board` for each board.
  JSON bodies are stored as JSON. Anything else, including Y Combinator HTML,
  is stored as `{ "text": "..." }`.
- The Jooble partner key is the last segment of the request URL. The stored
  URL is `https://br.jooble.org/api/` with that segment removed.
- Pages are inserted in batches after the catalog transaction commits. A
  failure to insert, truncate, or enforce retention is logged and does not
  roll back or fail the ingest.
- A run where every source succeeds stores no pages and truncates
  `ingest_raw_pages`, so each run's pages (about 85 MB) do not pile up against
  the Supabase Free 500 MB limit. `TRUNCATE` frees the table's files at once;
  `DELETE` would leave dead tuples that only `VACUUM FULL` returns to the
  plan.
- A run with a failed source keeps only that source's pages for replay, and the
  next clean run clears them. `INGEST_KEEP_RAW_PAGES=true` keeps every source's
  pages on every run.
- A run that keeps pages deletes pages whose `fetched_at` is older than
  `INGEST_RAW_RETENTION_DAYS` (default 30).
- `pnpm replay:raw --run-id <uuid> --source <name>` re-reads that run's pages
  and passes them through the current source normalizers. It prints page,
  failure, normalized, unchanged, changed, and not-stored counts, plus the
  changed field names. It does not write jobs or raw pages. Replay stops at
  the normalizer: classification, the recruiting-lane filter, and dedupe
  across sources are not reapplied.

## Not stored

Retries that the client cancels before the adapter reads a body are not
stored. A final error response is stored when a collector is active, because
discarding it reads the body.

## Production

The table is created by `prisma/migrations/20261207042947_ingest_raw_pages`.
The scheduled ingest applies it with `pnpm db:deploy` before fetching. Do not
run that migration against production from a workstation.
