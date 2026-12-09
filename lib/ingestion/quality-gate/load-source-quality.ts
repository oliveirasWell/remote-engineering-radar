import { Prisma } from '@prisma/client';
import type { RootDb } from '@/lib/db/client';
import { qualityLookbackStart } from './constants';
import type { SourceQualitySample } from './evaluate-source-quality';

type SourceQualityRow = {
  runId: string;
  source: string;
  fetched: number;
  eligible: number;
  persisted: number;
  error: string | null;
};

const toSample = (row: SourceQualityRow): SourceQualitySample => ({
  source: row.source,
  fetched: row.fetched,
  eligible: row.eligible,
  persisted: row.persisted,
  error: row.error,
});

/** The latest run, and earlier runs in its lookback window. Null when nothing has been ingested. */
export const loadLatestSourceQuality = async (
  db: RootDb,
  lookbackDays: number,
): Promise<{
  current: SourceQualitySample[];
  history: SourceQualitySample[];
} | null> => {
  const latest = await db.ingestionRun.findFirst({
    orderBy: { completedAt: 'desc' },
    select: { id: true, completedAt: true },
  });
  if (!latest) {
    return null;
  }

  const rows = await db.$queryRaw<SourceQualityRow[]>(Prisma.sql`
    SELECT
      run.run_id AS "runId",
      run.source,
      run.fetched,
      run.eligible,
      run.persisted,
      run.error
    FROM ingestion_source_runs run
    JOIN ingestion_runs ingestion ON ingestion.id = run.run_id
    WHERE ingestion.completed_at >= ${qualityLookbackStart(latest.completedAt, lookbackDays)}
      AND ingestion.completed_at <= ${latest.completedAt}
  `);
  return {
    current: rows.filter((row) => row.runId === latest.id).map(toSample),
    history: rows.filter((row) => row.runId !== latest.id).map(toSample),
  };
};
