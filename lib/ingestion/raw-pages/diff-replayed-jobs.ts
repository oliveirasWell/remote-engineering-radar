import type { NormalizedJob } from '@/lib/sources/types';

export const REPLAY_FIELD_TITLE = 'title';
export const REPLAY_FIELD_URL = 'url';
export const REPLAY_FIELD_LOCATION = 'location';
export const REPLAY_FIELD_DESCRIPTION = 'description';
export const REPLAY_FIELD_REMOTE_POLICY = 'remotePolicy';
export const REPLAY_FIELD_COUNTRIES = 'countries';

export type StoredJobSnapshot = {
  sourceJobId: string;
  title: string;
  url: string;
  location: string | null;
  description: string | null;
  remotePolicy: string | null;
  countries: string[];
};

export type ReplayDifference = {
  sourceJobId: string;
  fields: string[];
};

export type ReplayDiff = {
  normalized: number;
  unchanged: number;
  changed: number;
  notStored: number;
  differences: ReplayDifference[];
};

const textOrNull = (value: string | null | undefined): string | null =>
  value ?? null;

const sameCountries = (
  replayed: readonly string[] | undefined,
  stored: readonly string[],
): boolean =>
  replayed === undefined ||
  [...replayed].sort().join('\u0001') === [...stored].sort().join('\u0001');

const changedFields = (
  replayed: NormalizedJob,
  stored: StoredJobSnapshot,
): string[] => [
  ...(replayed.title === stored.title ? [] : [REPLAY_FIELD_TITLE]),
  ...(replayed.url === stored.url ? [] : [REPLAY_FIELD_URL]),
  ...(textOrNull(replayed.location) === stored.location
    ? []
    : [REPLAY_FIELD_LOCATION]),
  ...(textOrNull(replayed.description) === stored.description
    ? []
    : [REPLAY_FIELD_DESCRIPTION]),
  ...(replayed.remotePolicy === undefined ||
  textOrNull(replayed.remotePolicy) === stored.remotePolicy
    ? []
    : [REPLAY_FIELD_REMOTE_POLICY]),
  ...(sameCountries(replayed.countries, stored.countries)
    ? []
    : [REPLAY_FIELD_COUNTRIES]),
];

const NOT_STORED = 'not_stored';
const CHANGED = 'changed';
const UNCHANGED = 'unchanged';

export const diffReplayedJobs = (
  replayed: readonly NormalizedJob[],
  stored: readonly StoredJobSnapshot[],
): ReplayDiff => {
  const storedById = new Map(stored.map((job) => [job.sourceJobId, job]));
  const rows = replayed.map((job) => {
    const current = storedById.get(job.sourceJobId);
    if (!current) {
      return { sourceJobId: job.sourceJobId, status: NOT_STORED, fields: [] };
    }
    const fields = changedFields(job, current);
    return {
      sourceJobId: job.sourceJobId,
      status: fields.length === 0 ? UNCHANGED : CHANGED,
      fields,
    };
  });
  const differences = rows.flatMap((row) =>
    row.status === CHANGED
      ? [{ sourceJobId: row.sourceJobId, fields: row.fields }]
      : [],
  );
  return {
    normalized: rows.length,
    unchanged: rows.filter((row) => row.status === UNCHANGED).length,
    changed: differences.length,
    notStored: rows.filter((row) => row.status === NOT_STORED).length,
    differences,
  };
};
