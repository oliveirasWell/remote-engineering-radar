import { Prisma } from '@prisma/client';
import type { RootDb } from '@/lib/db/client';
import { createIngestRawPagesRepository } from '@/lib/db/repositories/ingest-raw-pages-repository';
import { diffReplayedJobs, type StoredJobSnapshot } from './diff-replayed-jobs';
import { formatReplayReport } from './format-replay-report';
import { replayRawPages } from './replay-raw-pages';

const toCountries = (value: Prisma.JsonValue): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

const toSnapshot = (job: {
  sourceJobId: string;
  title: string;
  url: string;
  location: string | null;
  description: string | null;
  remotePolicy: string | null;
  countries: Prisma.JsonValue;
}): StoredJobSnapshot => ({
  sourceJobId: job.sourceJobId,
  title: job.title,
  url: job.url,
  location: job.location,
  description: job.description,
  remotePolicy: job.remotePolicy,
  countries: toCountries(job.countries),
});

/** Reads raw pages and current jobs, then prints a dry-run diff. */
export const replayStoredRun = async (
  db: RootDb,
  runId: string,
  source: string,
): Promise<string> => {
  const pages = await createIngestRawPagesRepository(db).listByRunSource(
    runId,
    source,
  );
  const replay = replayRawPages(pages);
  const stored =
    replay.jobs.length === 0
      ? []
      : await db.job.findMany({
          where: {
            source,
            sourceJobId: { in: replay.jobs.map((job) => job.sourceJobId) },
          },
          select: {
            sourceJobId: true,
            title: true,
            url: true,
            location: true,
            description: true,
            remotePolicy: true,
            countries: true,
          },
        });
  return formatReplayReport(
    replay,
    diffReplayedJobs(replay.jobs, stored.map(toSnapshot)),
  );
};
