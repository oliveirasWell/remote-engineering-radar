import { pathToFileURL } from 'node:url';
import {
  createGitHubIssueClient,
  publishIssueAlert,
  requireEnv,
  type IssueAlertClient,
} from './publish-issue-alert';

export const INGEST_FAILURE_ISSUE_TITLE = '[severe] Production ingest failed';

export const INGEST_FAILURE_ALERT_MESSAGE =
  'Production ingest failed. The catalog was not updated.';

export type IngestFailureDetails = {
  runUrl: string;
  eventName: string;
  sha: string;
};

export type IngestFailureIssueClient = IssueAlertClient;

export const ingestFailureIssueBody = ({
  runUrl,
  eventName,
  sha,
}: IngestFailureDetails): string =>
  [
    INGEST_FAILURE_ALERT_MESSAGE,
    '',
    `Run: ${runUrl}`,
    `Event: ${eventName}`,
    `Commit: ${sha}`,
  ].join('\n');

export const publishIngestFailureAlert = (
  client: IngestFailureIssueClient,
  details: IngestFailureDetails,
): Promise<'created' | 'commented'> =>
  publishIssueAlert(
    client,
    INGEST_FAILURE_ISSUE_TITLE,
    ingestFailureIssueBody(details),
  );

const alert = async (): Promise<void> => {
  const outcome = await publishIngestFailureAlert(
    createGitHubIssueClient(
      requireEnv('GITHUB_TOKEN'),
      requireEnv('GITHUB_REPOSITORY'),
    ),
    {
      runUrl: requireEnv('INGEST_RUN_URL'),
      eventName: requireEnv('INGEST_EVENT_NAME'),
      sha: requireEnv('INGEST_SHA'),
    },
  );
  console.log(`Ingest failure alert ${outcome}`);
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  alert().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
