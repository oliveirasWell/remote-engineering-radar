import { pathToFileURL } from 'node:url';
import type { IngestFailureDetails } from './ingest-failure-alert';
import {
  createGitHubIssueClient,
  publishIssueAlert,
  requireEnv,
  type IssueAlertClient,
} from './publish-issue-alert';

export const DIGEST_METRICS_ISSUE_TITLE =
  '[warning] Digest/metrics step failed';

export const DIGEST_METRICS_ALERT_MESSAGE =
  'A digest or metrics step failed. The ingest catalog was kept.';

export const STEP_OUTCOME_FAILURE = 'failure';
export const METRICS_STEP_NAME = 'metrics';
export const DIGEST_STEP_NAME = 'digest';
export const METRICS_OUTCOME_ENV = 'METRICS_OUTCOME';
export const DIGEST_OUTCOME_ENV = 'DIGEST_OUTCOME';

const stepIfFailed = (outcome: string | undefined, name: string): string[] =>
  outcome === STEP_OUTCOME_FAILURE ? [name] : [];

export const failedDigestMetricsSteps = (outcomes: {
  metrics?: string;
  digest?: string;
}): string[] => [
  ...stepIfFailed(outcomes.metrics, METRICS_STEP_NAME),
  ...stepIfFailed(outcomes.digest, DIGEST_STEP_NAME),
];

export const formatDigestMetricsAlertBody = (
  details: IngestFailureDetails,
  steps: readonly string[],
): string =>
  [
    DIGEST_METRICS_ALERT_MESSAGE,
    '',
    `Run: ${details.runUrl}`,
    `Event: ${details.eventName}`,
    `Commit: ${details.sha}`,
    `Steps: ${steps.join(', ')}`,
  ].join('\n');

export const publishDigestMetricsAlert = (
  client: IssueAlertClient,
  details: IngestFailureDetails,
  outcomes: { metrics?: string; digest?: string },
): Promise<'ok' | 'created' | 'commented'> => {
  const steps = failedDigestMetricsSteps(outcomes);
  return steps.length === 0
    ? Promise.resolve('ok')
    : publishIssueAlert(
        client,
        DIGEST_METRICS_ISSUE_TITLE,
        formatDigestMetricsAlertBody(details, steps),
      );
};

const alert = async (): Promise<void> => {
  const outcome = await publishDigestMetricsAlert(
    createGitHubIssueClient(
      requireEnv('GITHUB_TOKEN'),
      requireEnv('GITHUB_REPOSITORY'),
    ),
    {
      runUrl: requireEnv('INGEST_RUN_URL'),
      eventName: requireEnv('INGEST_EVENT_NAME'),
      sha: requireEnv('INGEST_SHA'),
    },
    {
      metrics: process.env[METRICS_OUTCOME_ENV],
      digest: process.env[DIGEST_OUTCOME_ENV],
    },
  );
  console.log(
    outcome === 'ok'
      ? 'Digest and metrics steps ok'
      : `Digest/metrics alert ${outcome}`,
  );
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
