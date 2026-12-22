import {
  QUALITY_DROP_ELIGIBLE,
  QUALITY_DROP_FETCHED,
  QUALITY_DROP_PERSISTED,
  type QualityDropReason,
} from './constants';

export type SourceQualitySample = {
  source: string;
  fetched: number;
  eligible: number;
  persisted: number;
  error: string | null;
};

export type SourceQualityAlert = {
  source: string;
  reasons: QualityDropReason[];
  fetched: number;
  eligible: number;
  persisted: number;
  fetchedAverage: number;
  eligibleAverage: number;
  persistedAverage: number;
};

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const eligibleDropped = (
  eligible: number,
  eligibleAverage: number,
  dropRatio: number,
): boolean =>
  eligibleAverage > 0 &&
  (eligibleAverage - eligible) / eligibleAverage > dropRatio;

const bySourceName = (
  left: SourceQualityAlert,
  right: SourceQualityAlert,
): number => left.source.localeCompare(right.source, 'en');

const optionalReason = (
  include: boolean,
  reason: QualityDropReason,
): QualityDropReason[] => (include ? [reason] : []);

/**
 * A source is healthy when enough successful runs in the window averaged
 * more than zero fetched and persisted jobs. A drop is strictly greater
 * than the configured ratio, so a 70% line does not alert at exactly 70%.
 */
export const evaluateSourceQuality = (
  current: readonly SourceQualitySample[],
  history: readonly SourceQualitySample[],
  options: { minRuns: number; eligibleDropRatio: number },
): SourceQualityAlert[] => {
  const historyBySource = Map.groupBy(history, (row) => row.source);
  return current
    .flatMap((row) => {
      const prior = (historyBySource.get(row.source) ?? []).filter(
        (sample) => sample.error == null,
      );
      if (prior.length < options.minRuns) {
        return [];
      }
      const fetchedAverage = average(prior.map((sample) => sample.fetched));
      const persistedAverage = average(prior.map((sample) => sample.persisted));
      const eligibleAverage = average(prior.map((sample) => sample.eligible));
      if (fetchedAverage <= 0 || persistedAverage <= 0) {
        return [];
      }
      const reasons = [
        ...optionalReason(row.fetched === 0, QUALITY_DROP_FETCHED),
        ...optionalReason(row.persisted === 0, QUALITY_DROP_PERSISTED),
        ...optionalReason(
          eligibleDropped(
            row.eligible,
            eligibleAverage,
            options.eligibleDropRatio,
          ),
          QUALITY_DROP_ELIGIBLE,
        ),
      ];
      return reasons.length === 0
        ? []
        : [
            {
              source: row.source,
              reasons,
              fetched: row.fetched,
              eligible: row.eligible,
              persisted: row.persisted,
              fetchedAverage,
              eligibleAverage,
              persistedAverage,
            },
          ];
    })
    .sort(bySourceName);
};

/**
 * A source that failed outright is reported but is not a quality drop: the
 * ingest step already decided the run can tolerate it.
 */
export const evaluateIngestQuality = (
  current: readonly SourceQualitySample[],
  history: readonly SourceQualitySample[],
  options: { minRuns: number; eligibleDropRatio: number },
): { alerts: SourceQualityAlert[]; failedSources: SourceQualitySample[] } => ({
  alerts: evaluateSourceQuality(
    current.filter((row) => row.error === null),
    history,
    options,
  ),
  failedSources: current.filter((row) => row.error !== null),
});
