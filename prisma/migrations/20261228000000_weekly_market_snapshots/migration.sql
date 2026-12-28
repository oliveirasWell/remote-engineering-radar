-- CreateTable
CREATE TABLE IF NOT EXISTS "weekly_market_snapshots" (
    "week" TEXT NOT NULL,
    "start" DATE NOT NULL,
    "total" INTEGER NOT NULL,
    "company_count" INTEGER NOT NULL,
    "breakdowns" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weekly_market_snapshots_pkey" PRIMARY KEY ("week")
);

-- The application accesses this through Prisma on the server, never the Data API.
ALTER TABLE "weekly_market_snapshots" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "weekly_market_snapshots" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "weekly_market_snapshots" FROM authenticated;
    END IF;
END
$$;
