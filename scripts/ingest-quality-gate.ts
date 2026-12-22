import { pathToFileURL } from 'node:url';
import { createDb, disconnectDb } from '../lib/db/client';
import { readIngestQualityOptions } from '../lib/ingestion/quality-gate/constants';
import { evaluateIngestQuality } from '../lib/ingestion/quality-gate/evaluate-source-quality';
import { loadLatestSourceQuality } from '../lib/ingestion/quality-gate/load-source-quality';
import { createGitHubIssueClient, requireEnv } from './publish-issue-alert';
import { publishQualityAlertIfNeeded } from './publish-quality-alert';

const main = async (): Promise<void> => {
  const options = readIngestQualityOptions(process.env);
  const db = createDb();
  try {
    const loaded = await loadLatestSourceQuality(db, options.lookbackDays);
    const { alerts, failedSources } = evaluateIngestQuality(
      loaded?.current ?? [],
      loaded?.history ?? [],
      options,
    );
    if (alerts.length === 0 && failedSources.length === 0) {
      console.log('Ingest quality ok');
      return;
    }
    const outcome = await publishQualityAlertIfNeeded(
      createGitHubIssueClient(
        requireEnv('GITHUB_TOKEN'),
        requireEnv('GITHUB_REPOSITORY'),
      ),
      {
        runUrl: requireEnv('INGEST_RUN_URL'),
        eventName: requireEnv('INGEST_EVENT_NAME'),
        sha: requireEnv('INGEST_SHA'),
      },
      alerts,
      failedSources,
    );
    console.log(`Ingest quality alert ${outcome}`);
    if (alerts.length > 0) {
      process.exitCode = 1;
    }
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
