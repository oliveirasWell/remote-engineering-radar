import {
  formatQualityAlertBody,
  INGEST_QUALITY_ISSUE_TITLE,
  type FailedSource,
  type QualityAlertDetails,
} from '@/lib/ingestion/quality-gate/format-quality-alert';
import type { SourceQualityAlert } from '@/lib/ingestion/quality-gate/evaluate-source-quality';
import {
  publishIssueAlert,
  type IssueAlertClient,
} from './publish-issue-alert';

export const publishQualityAlertIfNeeded = (
  client: IssueAlertClient,
  details: QualityAlertDetails,
  alerts: readonly SourceQualityAlert[],
  failedSources: readonly FailedSource[] = [],
): Promise<'ok' | 'created' | 'commented'> =>
  alerts.length === 0 && failedSources.length === 0
    ? Promise.resolve('ok')
    : publishIssueAlert(
        client,
        INGEST_QUALITY_ISSUE_TITLE,
        formatQualityAlertBody(details, alerts, failedSources),
      );
