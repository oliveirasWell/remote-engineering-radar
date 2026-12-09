import type { NormalizedJob } from '@/lib/sources/types';
import {
  diffReplayedJobs,
  REPLAY_FIELD_TITLE,
  type StoredJobSnapshot,
} from './diff-replayed-jobs';

const STORED_ID = '4001';
const MISSING_ID = '4002';
const TITLE = 'Senior Frontend Engineer';
const NEXT_TITLE = 'Staff Frontend Engineer';
const URL = 'https://boards.greenhouse.io/acme/jobs/4001';

const job = (overrides: Partial<NormalizedJob> = {}): NormalizedJob => ({
  source: 'greenhouse',
  sourceJobId: STORED_ID,
  company: { name: 'Acme Robotics' },
  title: TITLE,
  url: URL,
  technologies: [],
  ...overrides,
});

const stored = (
  overrides: Partial<StoredJobSnapshot> = {},
): StoredJobSnapshot => ({
  sourceJobId: STORED_ID,
  title: TITLE,
  url: URL,
  location: null,
  description: null,
  remotePolicy: null,
  countries: [],
  ...overrides,
});

describe('diffReplayedJobs', () => {
  it('counts unchanged, changed, and not-yet-stored jobs', () => {
    const diff = diffReplayedJobs(
      [
        job(),
        job({ sourceJobId: MISSING_ID, url: `${URL}/missing` }),
        job({ sourceJobId: '4003', title: NEXT_TITLE, url: `${URL}/changed` }),
      ],
      [
        stored(),
        stored({ sourceJobId: '4003', title: TITLE, url: `${URL}/changed` }),
      ],
    );

    expect(diff).toMatchObject({
      normalized: 3,
      unchanged: 1,
      changed: 1,
      notStored: 1,
    });
    expect(diff.differences).toEqual([
      { sourceJobId: '4003', fields: [REPLAY_FIELD_TITLE] },
    ]);
  });
});
