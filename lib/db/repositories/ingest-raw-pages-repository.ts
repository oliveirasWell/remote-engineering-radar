import { Prisma } from '@prisma/client';
import type { Db } from '../client';
import { RAW_PAGE_INSERT_BATCH_SIZE } from './constants';

export type NewRawPage = {
  source: string;
  board: string | null;
  url: string;
  httpStatus: number;
  fetchedAt: Date;
  bodyText: string;
};

export type StoredRawPage = {
  id: string;
  runId: string;
  source: string;
  board: string | null;
  url: string;
  httpStatus: number;
  fetchedAt: Date;
  body: Prisma.JsonValue;
};

const chunkRows = <T>(rows: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, index) =>
    rows.slice(index * size, index * size + size),
  );

/** Parsed JSON when the body is an object or array; otherwise the original text. */
export const rawBodyFromText = (text: string): Prisma.InputJsonValue => {
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === 'object') {
      return parsed as Prisma.InputJsonValue;
    }
  } catch {
    // HTML listings and other non-JSON pages are stored as text.
  }
  return { text };
};

const insertBatches = async (
  db: Db,
  batches: readonly (readonly NewRawPage[])[],
  runId: string,
): Promise<void> => {
  const [batch, ...rest] = batches;
  if (batch === undefined) {
    return;
  }
  await db.ingestRawPage.createMany({
    data: batch.map((page) => ({
      runId,
      source: page.source,
      board: page.board,
      url: page.url,
      httpStatus: page.httpStatus,
      fetchedAt: page.fetchedAt,
      body: rawBodyFromText(page.bodyText),
    })),
  });
  await insertBatches(db, rest, runId);
};

export const createIngestRawPagesRepository = (db: Db) => ({
  insertMany: async (
    runId: string,
    pages: readonly NewRawPage[],
  ): Promise<void> => {
    if (pages.length === 0) {
      return;
    }
    await insertBatches(
      db,
      chunkRows(pages, RAW_PAGE_INSERT_BATCH_SIZE),
      runId,
    );
  },

  deleteFetchedBefore: async (cutoff: Date): Promise<number> =>
    (
      await db.ingestRawPage.deleteMany({
        where: { fetchedAt: { lt: cutoff } },
      })
    ).count,

  // TRUNCATE returns the table's disk space at once; DELETE leaves dead
  // tuples that only VACUUM FULL gives back to the 500 MB plan quota.
  truncate: async (): Promise<void> => {
    await db.$executeRaw`TRUNCATE TABLE "ingest_raw_pages"`;
  },

  listByRunSource: async (
    runId: string,
    source: string,
  ): Promise<StoredRawPage[]> =>
    db.ingestRawPage.findMany({
      where: { runId, source },
      orderBy: [{ fetchedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        runId: true,
        source: true,
        board: true,
        url: true,
        httpStatus: true,
        fetchedAt: true,
        body: true,
      },
    }),
});
