import { pathToFileURL } from 'node:url';
import { createDb, disconnectDb } from '../lib/db/client';
import { replayStoredRun } from '../lib/ingestion/raw-pages/replay-stored-run';

const RUN_ID_FLAG = '--run-id';
const SOURCE_FLAG = '--source';
const RUN_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const readFlag = (flag: string): string => {
  const index = process.argv.indexOf(flag);
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Missing ${flag}`);
  }
  return value;
};

const main = async (): Promise<void> => {
  const runId = readFlag(RUN_ID_FLAG);
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error('run id must be a UUID');
  }
  const source = readFlag(SOURCE_FLAG);
  const db = createDb();
  try {
    console.log(await replayStoredRun(db, runId, source));
  } finally {
    await disconnectDb(db);
  }
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
