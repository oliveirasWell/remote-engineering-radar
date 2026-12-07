-- CreateTable
CREATE TABLE IF NOT EXISTS "ingest_raw_pages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "run_id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "board" TEXT,
    "url" TEXT NOT NULL,
    "http_status" INTEGER NOT NULL,
    "fetched_at" TIMESTAMPTZ(6) NOT NULL,
    "body" JSONB NOT NULL,

    CONSTRAINT "ingest_raw_pages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ingest_raw_pages_run_id_idx" ON "ingest_raw_pages"("run_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ingest_raw_pages_source_fetched_at_idx" ON "ingest_raw_pages"("source", "fetched_at");

-- The application accesses this through Prisma on the server, never the Data API.
ALTER TABLE "ingest_raw_pages" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "ingest_raw_pages" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "ingest_raw_pages" FROM authenticated;
    END IF;
END
$$;
