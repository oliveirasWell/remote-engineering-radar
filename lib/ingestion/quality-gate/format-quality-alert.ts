import {
  INGEST_QUALITY_LOOKBACK_DAYS,
  QUALITY_DROP_ELIGIBLE,
  QUALITY_DROP_FETCHED,
  QUALITY_DROP_PERSISTED,
  type QualityDropReason,
} from './constants';
import type {
  SourceQualityAlert,
  SourceQualitySample,
} from './evaluate-source-quality';

export const INGEST_QUALITY_ISSUE_TITLE = '[warning] Ingest quality drop';

export const INGEST_QUALITY_ALERT_MESSAGE =
  'Ingest quality dropped. The catalog from this run was kept.';

export type QualityAlertDetails = {
  runUrl: string;
  eventName: string;
  sha: string;
};

export type FailedSource = Pick<SourceQualitySample, 'source' | 'error'>;

const formatAverage = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const eligibleDropPercent = (alert: SourceQualityAlert): number =>
  Math.round(
    ((alert.eligibleAverage - alert.eligible) / alert.eligibleAverage) * 100,
  );

const reasonText: Record<
  QualityDropReason,
  (alert: SourceQualityAlert, lookbackDays: number) => string
> = {
  [QUALITY_DROP_FETCHED]: (alert, lookbackDays) =>
    `fetched 0 (${lookbackDays}-day average ${formatAverage(alert.fetchedAverage)})`,
  [QUALITY_DROP_PERSISTED]: (alert, lookbackDays) =>
    `persisted 0 (${lookbackDays}-day average ${formatAverage(alert.persistedAverage)})`,
  [QUALITY_DROP_ELIGIBLE]: (alert, lookbackDays) =>
    `eligible ${alert.eligible} is ${eligibleDropPercent(alert)}% below the ${lookbackDays}-day average ${formatAverage(alert.eligibleAverage)}`,
};

export const formatQualityAlertBody = (
  details: QualityAlertDetails,
  alerts: readonly SourceQualityAlert[],
  failedSources: readonly FailedSource[] = [],
  lookbackDays = INGEST_QUALITY_LOOKBACK_DAYS,
): string =>
  [
    INGEST_QUALITY_ALERT_MESSAGE,
    '',
    `Run: ${details.runUrl}`,
    `Event: ${details.eventName}`,
    `Commit: ${details.sha}`,
    '',
    ...failedSources.map(
      ({ source, error }) => `- ${source}: failed: ${error}`,
    ),
    ...alerts.map(
      (alert) =>
        `- ${alert.source}: ${alert.reasons
          .map((reason) => reasonText[reason](alert, lookbackDays))
          .join('; ')}`,
    ),
  ].join('\n');
