import { cacheLife } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { createCompaniesRepository } from '@/lib/db/repositories/companies-repository';
import { createJobsRepository } from '@/lib/db/repositories/jobs-repository';
import { createTestDb } from '@/lib/db/test/create-test-db';
import type { Job } from '@/lib/jobs/types';
import {
  getJobDetailData,
  getJobsPageData,
  searchJobsPageData,
} from './get-jobs-page-data';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('@/lib/db/client', () => ({ getDb: vi.fn() }));
vi.mock(
  '@/lib/db/repositories/companies-repository',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('@/lib/db/repositories/companies-repository')
      >();
    return {
      ...original,
      createCompaniesRepository: vi.fn(original.createCompaniesRepository),
    };
  },
);

const MISSING_COMPANY_JOB = {
  source: 'frontendbr',
  sourceJobId: 'missing-company',
  title: 'Senior Frontend Engineer',
  url: 'https://example.com/jobs/missing-company',
  remotePolicy: 'remote',
};
const FALLBACK_NAMED_COMPANY = {
  name: 'Unknown company',
  slug: 'unknown-company',
  source: 'frontendbr',
};

const PUBLIC_COMPANY = {
  name: 'Acme Robotics',
  slug: 'acme-robotics',
  websiteUrl: 'https://acme.example',
  logoUrl: 'https://acme.example/logo.png',
  source: 'greenhouse',
};
const SENIORITY = 'senior';

const SORTING_CASES = [
  { ageMs: 7 * 24 * 60 * 60 * 1000, score: 95 },
  { ageMs: 0, score: 20 },
  { ageMs: null, score: 100 },
  { ageMs: 0, score: 60 },
];

describe('getJobsPageData', () => {
  it('orders by newest publication before limiting results and leaves undated jobs last', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db);
    const company = await createCompaniesRepository(db).create(
      FALLBACK_NAMED_COMPANY,
    );
    const jobsRepository = createJobsRepository(db);
    const now = Date.now();
    const savedJobs: Job[] = [];
    for (const [index, { ageMs, score }] of SORTING_CASES.entries()) {
      savedJobs.push(
        await jobsRepository.create({
          ...MISSING_COMPANY_JOB,
          sourceJobId: `${MISSING_COMPANY_JOB.sourceJobId}-${index}`,
          companyId: company.id,
          score,
          postedAt: ageMs === null ? undefined : new Date(now - ageMs),
        }),
      );
    }

    const newestIds = [3, 1, 0, 2].map((index) => savedJobs[index].id);
    expect((await getJobsPageData()).jobs.map((job) => job.id)).toEqual(
      newestIds,
    );
    expect(
      (await getJobsPageData({ limit: 2 })).jobs.map((job) => job.id),
    ).toEqual(newestIds.slice(0, 2));
  });

  it('pages through tied jobs without gaps or repeats and counts every match', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db);
    const company = await createCompaniesRepository(db).create(PUBLIC_COMPANY);
    const jobsRepository = createJobsRepository(db);
    const postedAt = new Date();
    const ids: string[] = [];
    for (const index of [0, 1, 2, 3, 4]) {
      const job = await jobsRepository.create({
        ...MISSING_COMPANY_JOB,
        sourceJobId: `tied-${index}`,
        companyId: company.id,
        postedAt,
      });
      ids.push(job.id);
    }

    const pages = await Promise.all(
      [undefined, 2, 3, 4].map((page) => getJobsPageData({ page, limit: 2 })),
    );

    expect(pages.map(({ jobs }) => jobs.map((job) => job.id))).toEqual([
      ids.toSorted().slice(0, 2),
      ids.toSorted().slice(2, 4),
      ids.toSorted().slice(4),
      [],
    ]);
    expect(pages.map(({ total }) => total)).toEqual([5, 5, 5, 5]);
  });

  it('reads a text search without opening a persistent cache entry', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db);
    const company = await createCompaniesRepository(db).create(PUBLIC_COMPANY);
    await createJobsRepository(db).create({
      ...MISSING_COMPANY_JOB,
      companyId: company.id,
    });
    vi.mocked(cacheLife).mockClear();

    await expect(
      searchJobsPageData({ q: PUBLIC_COMPANY.name }),
    ).resolves.toMatchObject({
      jobs: [{ title: MISSING_COMPANY_JOB.title }],
      total: 1,
    });
    await expect(
      searchJobsPageData({ q: FALLBACK_NAMED_COMPANY.name }),
    ).resolves.toEqual({ jobs: [], total: 0 });
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('distinguishes missing company names from actual names matching the fallback', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db as ReturnType<typeof getDb>);
    const companies = createCompaniesRepository(db);
    const company = await companies.create(FALLBACK_NAMED_COMPANY);
    const job = await createJobsRepository(db).create({
      ...MISSING_COMPANY_JOB,
      companyId: company.id,
    });

    expect((await getJobsPageData()).jobs[0]?.companyName).toBe(
      FALLBACK_NAMED_COMPANY.name,
    );
    expect((await getJobDetailData(job.id)).job?.companyName).toBe(
      FALLBACK_NAMED_COMPANY.name,
    );

    vi.mocked(createCompaniesRepository).mockReturnValue({
      ...companies,
      listByIds: vi.fn(async () => []),
      findById: vi.fn(async () => null),
    });
    try {
      expect((await getJobsPageData()).jobs[0]).toMatchObject({
        companyName: null,
        company: null,
      });
      expect((await getJobDetailData(job.id)).job).toMatchObject({
        companyName: null,
        company: null,
      });
    } finally {
      vi.mocked(createCompaniesRepository).mockReset();
    }
  });

  it('projects seniority and the public company fields', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db as ReturnType<typeof getDb>);
    const company = await createCompaniesRepository(db).create(PUBLIC_COMPANY);
    const job = await createJobsRepository(db).create({
      ...MISSING_COMPANY_JOB,
      companyId: company.id,
      seniority: SENIORITY,
    });
    const expected = {
      seniority: SENIORITY,
      company: {
        id: company.id,
        name: PUBLIC_COMPANY.name,
        slug: PUBLIC_COMPANY.slug,
        websiteUrl: PUBLIC_COMPANY.websiteUrl,
        logoUrl: PUBLIC_COMPANY.logoUrl,
      },
    };

    expect((await getJobsPageData()).jobs[0]).toMatchObject(expected);
    expect((await getJobDetailData(job.id)).job).toMatchObject(expected);
  });

  it('uses stored seniority when generating detail reasons', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db as ReturnType<typeof getDb>);
    const company = await createCompaniesRepository(db).create({
      name: 'Acme Robotics',
      slug: 'acme-robotics',
      source: 'frontendbr',
    });
    const job = await createJobsRepository(db).create({
      companyId: company.id,
      source: 'frontendbr',
      sourceJobId: '8542',
      title: 'Desenvolvedor Frontend',
      url: 'https://github.com/frontendbr/vagas/issues/8542',
      technologies: ['React', 'TypeScript'],
      seniority: 'senior',
      remotePolicy: 'remote',
      score: 50,
      description: 'Quoted listing body.',
    });

    const report = await getJobsPageData();
    expect(report.jobs[0]?.id).toBe(job.id);
    expect(report.jobs[0]).not.toHaveProperty('description');
    expect(report.jobs[0]).not.toHaveProperty('source');

    const detail = await getJobDetailData(job.id);
    expect(detail.job?.reasons).toContain('Senior');
    expect(detail.job?.description).toBe('Quoted listing body.');
    expect(detail.job?.source).toBe('frontendbr');
  });

  it('lists Brazilian on-site roles under the on-site filter and opens their detail page', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db as ReturnType<typeof getDb>);
    const company = await createCompaniesRepository(db).create(PUBLIC_COMPANY);
    const jobsRepository = createJobsRepository(db);
    // On-site jobs carry the −50 on-site penalty, so their score is negative.
    const onsite = await jobsRepository.create({
      companyId: company.id,
      source: 'greenhouse',
      sourceJobId: 'br-onsite',
      title: 'Analista de Dados',
      url: 'https://example.com/jobs/br-onsite',
      remotePolicy: 'onsite',
      countries: ['brazil'],
      score: -35,
    });
    await jobsRepository.create({
      companyId: company.id,
      source: 'greenhouse',
      sourceJobId: 'remote',
      title: 'Senior Frontend Engineer',
      url: 'https://example.com/jobs/remote',
      remotePolicy: 'remote',
      score: 60,
    });

    expect(
      (await getJobsPageData({ remote: 'onsite' })).jobs.map((job) => job.id),
    ).toEqual([onsite.id]);
    expect(
      (await getJobsPageData()).jobs.map((job) => job.remotePolicy),
    ).toEqual(['remote']);
    expect((await getJobDetailData(onsite.id)).job?.id).toBe(onsite.id);
  });
});
