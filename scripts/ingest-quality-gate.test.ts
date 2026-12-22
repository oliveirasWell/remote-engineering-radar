import { ASHBY_SOURCE_NAME } from '@/lib/sources/ashby/constants';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import {
  INGEST_QUALITY_LOOKBACK_DAYS,
  QUALITY_DROP_ELIGIBLE,
  QUALITY_DROP_FETCHED,
} from '@/lib/ingestion/quality-gate/constants';
import {
  formatQualityAlertBody,
  INGEST_QUALITY_ALERT_MESSAGE,
  INGEST_QUALITY_ISSUE_TITLE,
} from '@/lib/ingestion/quality-gate/format-quality-alert';
import type { SourceQualityAlert } from '@/lib/ingestion/quality-gate/evaluate-source-quality';
import { INGEST_FAILURE_ISSUE_TITLE } from './ingest-failure-alert';
import {
  publishIssueAlert,
  type IssueAlertClient,
} from './publish-issue-alert';
import { publishQualityAlertIfNeeded } from './publish-quality-alert';

const RUN_URL =
  'https://github.com/oliveirasWell/remote-engineering-radar/actions/runs/37779762726';
const EVENT_NAME = 'schedule';
const SHA = '4518e94ca4cb4f07b5f1efdef0a063585fb63f35';
const DETAILS = { runUrl: RUN_URL, eventName: EVENT_NAME, sha: SHA };
const OPEN_ISSUE_NUMBER = 12;

const alert = (
  source: string,
  reasons: SourceQualityAlert['reasons'],
): SourceQualityAlert => ({
  source,
  reasons,
  fetched: 0,
  eligible: 10,
  persisted: 4,
  fetchedAverage: 100,
  eligibleAverage: 80,
  persistedAverage: 40,
});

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

describe('formatQualityAlertBody', () => {
  it('names the run and each reason without claiming the catalog was lost', () => {
    const body = formatQualityAlertBody(DETAILS, [
      alert(GREENHOUSE_SOURCE_NAME, [
        QUALITY_DROP_FETCHED,
        QUALITY_DROP_ELIGIBLE,
      ]),
    ]);

    expect(body).toContain(INGEST_QUALITY_ALERT_MESSAGE);
    expect(body).toContain(RUN_URL);
    expect(body).toContain(EVENT_NAME);
    expect(body).toContain(SHA);
    expect(body).toContain(
      `- ${GREENHOUSE_SOURCE_NAME}: fetched 0 (${INGEST_QUALITY_LOOKBACK_DAYS}-day average 100); eligible 10 is 88% below the ${INGEST_QUALITY_LOOKBACK_DAYS}-day average 80`,
    );
    expect(body).not.toContain('catalog was not updated');
  });
});

describe('publishQualityAlertIfNeeded', () => {
  it('does not open an issue when every source stayed within bounds', async () => {
    const { github, createIssue, commentOnIssue } = client();

    await expect(
      publishQualityAlertIfNeeded(github, DETAILS, []),
    ).resolves.toBe('ok');

    expect(createIssue).not.toHaveBeenCalled();
    expect(commentOnIssue).not.toHaveBeenCalled();
  });

  it('opens a warning issue even when the severe ingest issue is already open', async () => {
    const { github, listOpenIssues, createIssue } = client();
    listOpenIssues.mockResolvedValueOnce([
      { number: OPEN_ISSUE_NUMBER, title: INGEST_FAILURE_ISSUE_TITLE },
    ]);
    const alerts = [alert(ASHBY_SOURCE_NAME, [QUALITY_DROP_FETCHED])];

    await expect(
      publishQualityAlertIfNeeded(github, DETAILS, alerts),
    ).resolves.toBe('created');

    expect(createIssue).toHaveBeenCalledWith(
      INGEST_QUALITY_ISSUE_TITLE,
      formatQualityAlertBody(DETAILS, alerts),
    );
  });

  it('reports a failed source when no other source dropped', async () => {
    const { github, createIssue } = client();
    const error = 'Ashby request failed: 403';

    await expect(
      publishQualityAlertIfNeeded(
        github,
        DETAILS,
        [],
        [{ source: ASHBY_SOURCE_NAME, error }],
      ),
    ).resolves.toBe('created');

    expect(createIssue).toHaveBeenCalledWith(
      INGEST_QUALITY_ISSUE_TITLE,
      expect.stringContaining(`- ${ASHBY_SOURCE_NAME}: failed: ${error}`),
    );
  });

  it('comments on the open warning issue instead of opening another one', async () => {
    const { github, listOpenIssues, createIssue, commentOnIssue } = client();
    listOpenIssues.mockResolvedValueOnce([
      { number: OPEN_ISSUE_NUMBER, title: INGEST_QUALITY_ISSUE_TITLE },
    ]);

    await expect(
      publishQualityAlertIfNeeded(github, DETAILS, [
        alert(GREENHOUSE_SOURCE_NAME, [QUALITY_DROP_FETCHED]),
      ]),
    ).resolves.toBe('commented');

    expect(commentOnIssue).toHaveBeenCalledWith(
      OPEN_ISSUE_NUMBER,
      expect.stringContaining(RUN_URL),
    );
    expect(createIssue).not.toHaveBeenCalled();
  });
});

describe('publishIssueAlert', () => {
  it('matches an issue by the exact title', async () => {
    const { github, listOpenIssues, createIssue } = client();
    listOpenIssues.mockResolvedValueOnce([
      { number: 4, title: `${INGEST_QUALITY_ISSUE_TITLE} (old)` },
    ]);

    await expect(
      publishIssueAlert(github, INGEST_QUALITY_ISSUE_TITLE, 'body'),
    ).resolves.toBe('created');

    expect(createIssue).toHaveBeenCalledWith(
      INGEST_QUALITY_ISSUE_TITLE,
      'body',
    );
  });
});
