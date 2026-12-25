import { LANE_ROLE_FOCUS_VALUES } from '@/lib/classification/lanes/lane-strategies';
import { LOCALES } from '@/lib/i18n/messages';
import { SITEMAP_MAX_JOBS } from '@/lib/seo/constants';
import { JOB_MAX_AGE_MS, REMOTE_POLICY_REMOTE } from '@/lib/jobs/constants';
import type { Db } from '../client';
import { createTestDb } from '../test/create-test-db';
import { createJobsRepository } from './jobs-repository';
import { createCompaniesRepository } from './companies-repository';
import { TEST_COMPANY, TEST_JOB } from './test-fixtures';

const OFF_LANE_ROLE_FOCUS = 'software';
const SITEMAP_PROTOCOL_URL_LIMIT = 50_000;
const NOW = new Date('2026-09-09T12:00:00Z');
const CUTOFF = new Date(NOW.getTime() - JOB_MAX_AGE_MS);
const EXPIRED = new Date(CUTOFF.getTime() - 1);

describe('sitemap jobs query', () => {
  it('includes every public job at the age boundary but excludes inactive, expired, and nonremote rows', async () => {
    // Isolated PGlite fixture only; never connects to the application database.
    const db = await createTestDb();
    const repository = createJobsRepository(db);
    expect(repository).toHaveProperty('listSitemapJobs', expect.any(Function));
    const company = await createCompaniesRepository(db).create(TEST_COMPANY);
    const inputs = [
      ...Array.from({ length: 105 }, () => ({ postedAt: NOW })),
      { postedAt: CUTOFF },
      { postedAt: null, firstSeenAt: CUTOFF },
      { postedAt: EXPIRED, firstSeenAt: NOW },
      { postedAt: null, firstSeenAt: EXPIRED },
      { postedAt: NOW, isActive: false },
      { postedAt: NOW, remotePolicy: 'hybrid' },
      { postedAt: NOW, remotePolicy: 'onsite' },
      { postedAt: NOW, remotePolicy: undefined },
    ];
    const created = await Promise.all(
      inputs.map((input, index) =>
        repository.create({
          ...TEST_JOB,
          companyId: company.id,
          sourceJobId: `${TEST_JOB.sourceJobId}-${index}`,
          technologies: [...TEST_JOB.technologies],
          roleFocus: [LANE_ROLE_FOCUS_VALUES[0]],
          remotePolicy: REMOTE_POLICY_REMOTE,
          ...input,
        }),
      ),
    );
    const result = await repository.listSitemapJobs(NOW);
    expect(result).toStrictEqual([
      ...created
        .slice(0, 105)
        .map(({ id }) => ({ id }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      { id: created[105].id },
      { id: created[106].id },
    ]);
  });

  it('lists jobs of every lane, newest first, and leaves out jobs on no lane', async () => {
    const db = await createTestDb();
    const repository = createJobsRepository(db);
    const company = await createCompaniesRepository(db).create(TEST_COMPANY);
    const createJob = (roleFocus: string[], index: number) =>
      repository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId: `${TEST_JOB.sourceJobId}-${index}`,
        technologies: [...TEST_JOB.technologies],
        roleFocus,
        postedAt: new Date(NOW.getTime() - index),
      });
    const onLane = await Promise.all(
      LANE_ROLE_FOCUS_VALUES.map((lane, index) => createJob([lane], index)),
    );
    await createJob([], LANE_ROLE_FOCUS_VALUES.length);
    await createJob([OFF_LANE_ROLE_FOCUS], LANE_ROLE_FOCUS_VALUES.length + 1);

    await expect(repository.listSitemapJobs(NOW)).resolves.toStrictEqual(
      onLane.map(({ id }) => ({ id })),
    );
  });

  it('caps the query so both language versions stay under the 50,000 URL limit', async () => {
    const findMany = vi.fn(async () => []);
    await createJobsRepository({
      job: { findMany },
    } as unknown as Db).listSitemapJobs(NOW);

    expect(findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ take: SITEMAP_MAX_JOBS }),
    );
    expect(SITEMAP_MAX_JOBS * LOCALES.length).toBeLessThan(
      SITEMAP_PROTOCOL_URL_LIMIT / 2,
    );
  });
});
