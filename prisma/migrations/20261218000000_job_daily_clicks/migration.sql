-- CreateTable
CREATE TABLE IF NOT EXISTS "job_daily_clicks" (
    "job_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "click_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "job_daily_clicks_pkey" PRIMARY KEY ("job_id", "day"),
    CONSTRAINT "job_daily_clicks_job_id_jobs_id_fk" FOREIGN KEY ("job_id")
        REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "job_daily_clicks_day_click_count_idx" ON "job_daily_clicks"("day", "click_count" DESC);

-- The application accesses this through Prisma on the server, never the Data API.
ALTER TABLE "job_daily_clicks" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "job_daily_clicks" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "job_daily_clicks" FROM authenticated;
    END IF;
END
$$;
