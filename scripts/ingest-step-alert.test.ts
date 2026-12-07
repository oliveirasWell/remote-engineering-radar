import {
  DIGEST_METRICS_ALERT_MESSAGE,
  DIGEST_METRICS_ISSUE_TITLE,
  DIGEST_STEP_NAME,
  formatDigestMetricsAlertBody,
  METRICS_STEP_NAME,
  publishDigestMetricsAlert,
  STEP_OUTCOME_FAILURE,
} from './ingest-step-alert';
import { INGEST_FAILURE_ISSUE_TITLE } from './ingest-failure-alert';
import type { IssueAlertClient } from './publish-issue-alert';

const RUN_URL =
  'https://github.com/oliveirasWell/remote-engineering-radar/actions/runs/37779762726';
const EVENT_NAME = 'schedule';
const SHA = '4518e94ca4cb4f07b5f1efdef0a063585fb63f35';
const DETAILS = { runUrl: RUN_URL, eventName: EVENT_NAME, sha: SHA };
const OPEN_ISSUE_NUMBER = 18;

const client = () => {
  const listOpenIssues = vi.fn<IssueAlertClient['listOpenIssues']>(
    async () => [],
  );
  const createIssue = vi.fn<IssueAlertClient['createIssue']>();
  const commentOnIssue = vi.fn<IssueAlertClient['commentOnIssue']>();
  const github: IssueAlertClient = {
    listOpenIssues,
    createIssue,
    commentOnIssue,
  };
  return { github, listOpenIssues, createIssue, commentOnIssue };
};

describe('publishDigestMetricsAlert', () => {
  it('does nothing when neither step failed', async () => {
    const { github, createIssue, commentOnIssue } = client();

    await expect(
      publishDigestMetricsAlert(github, DETAILS, {
        metrics: 'success',
        digest: 'skipped',
      }),
    ).resolves.toBe('ok');

    expect(createIssue).not.toHaveBeenCalled();
    expect(commentOnIssue).not.toHaveBeenCalled();
  });

  it('opens a warning that names only the failed steps', async () => {
    const { github, listOpenIssues, createIssue } = client();
    listOpenIssues.mockResolvedValueOnce([
      { number: 4, title: INGEST_FAILURE_ISSUE_TITLE },
    ]);

    await expect(
      publishDigestMetricsAlert(github, DETAILS, {
        metrics: STEP_OUTCOME_FAILURE,
        digest: 'skipped',
      }),
    ).resolves.toBe('created');

    expect(createIssue).toHaveBeenCalledWith(
      DIGEST_METRICS_ISSUE_TITLE,
      formatDigestMetricsAlertBody(DETAILS, [METRICS_STEP_NAME]),
    );
    const body = createIssue.mock.calls[0]?.[1];
    expect(body).toContain(DIGEST_METRICS_ALERT_MESSAGE);
    expect(body).toContain(`Steps: ${METRICS_STEP_NAME}`);
    expect(body).not.toContain(
      `Steps: ${METRICS_STEP_NAME}, ${DIGEST_STEP_NAME}`,
    );
    expect(body).not.toContain(`Steps: ${DIGEST_STEP_NAME}`);
  });

  it('comments when both steps failed and the warning issue is already open', async () => {
    const { github, listOpenIssues, createIssue, commentOnIssue } = client();
    listOpenIssues.mockResolvedValueOnce([
      { number: OPEN_ISSUE_NUMBER, title: DIGEST_METRICS_ISSUE_TITLE },
    ]);

    await expect(
      publishDigestMetricsAlert(github, DETAILS, {
        metrics: STEP_OUTCOME_FAILURE,
        digest: STEP_OUTCOME_FAILURE,
      }),
    ).resolves.toBe('commented');

    expect(commentOnIssue).toHaveBeenCalledWith(
      OPEN_ISSUE_NUMBER,
      expect.stringContaining(
        `Steps: ${METRICS_STEP_NAME}, ${DIGEST_STEP_NAME}`,
      ),
    );
    expect(createIssue).not.toHaveBeenCalled();
  });
});
