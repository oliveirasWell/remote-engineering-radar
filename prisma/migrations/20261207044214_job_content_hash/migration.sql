-- Canonical listing hash. Nullable so the first upsert after this column
-- exists treats every stored row as changed. IF NOT EXISTS because
-- scripts/prepare-prisma-baseline.sql carries the same columns.
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "content_hash" TEXT;

ALTER TABLE "ingestion_source_runs" ADD COLUMN IF NOT EXISTS "changed_jobs" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ingestion_source_runs" ADD COLUMN IF NOT EXISTS "unchanged_jobs" INTEGER NOT NULL DEFAULT 0;
