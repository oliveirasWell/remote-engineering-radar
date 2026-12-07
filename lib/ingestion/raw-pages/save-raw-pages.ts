import type { RootDb } from '@/lib/db/client';
import { createIngestRawPagesRepository } from '@/lib/db/repositories/ingest-raw-pages-repository';
import type { RawPageCapture } from '@/lib/sources/raw-fetch-context';
import { rawRetentionCutoff } from './constants';

export type SaveRawPagesInput = {
  runId: string;
  pages: readonly RawPageCapture[];
  retentionDays: number;
  now: Date;
};

export const saveRawPages = async (
  db: RootDb,
  input: SaveRawPagesInput,
): Promise<void> => {
  const repository = createIngestRawPagesRepository(db);
  await repository.insertMany(input.runId, input.pages);
  await repository.deleteFetchedBefore(
    rawRetentionCutoff(input.now, input.retentionDays),
  );
};
