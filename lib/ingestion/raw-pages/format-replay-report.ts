import type { ReplayDiff } from './diff-replayed-jobs';
import type { ReplayResult } from './replay-raw-pages';

export const formatReplayReport = (
  replay: ReplayResult,
  diff: ReplayDiff,
): string =>
  [
    `pages: ${replay.pages}`,
    `failures: ${replay.failures.length}`,
    `normalized: ${diff.normalized}`,
    `unchanged: ${diff.unchanged}`,
    `changed: ${diff.changed}`,
    `not_stored: ${diff.notStored}`,
    ...replay.failures.map(
      (failure) => `failure ${failure.url} ${failure.error}`,
    ),
    ...diff.differences.map(
      (difference) =>
        `changed ${difference.sourceJobId} ${difference.fields.join(' ')}`,
    ),
  ].join('\n');
