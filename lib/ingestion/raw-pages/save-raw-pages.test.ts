import { createCompaniesRepository } from '@/lib/db/repositories/companies-repository';
import { createIngestRawPagesRepository } from '@/lib/db/repositories/ingest-raw-pages-repository';
import { createJobsRepository } from '@/lib/db/repositories/jobs-repository';
import { TEST_COMPANY } from '@/lib/db/repositories/test-fixtures';
import { createTestDb } from '@/lib/db/test/create-test-db';
import {
  INGEST_KEEP_RAW_PAGES_ENV,
  INGEST_RAW_RETENTION_DAYS,
  readKeepRawPages,
  readRawRetentionDays,
  INGEST_RAW_RETENTION_DAYS_ENV,
} from './constants';
import { replayStoredRun } from './replay-stored-run';
import { saveRawPages } from './save-raw-pages';
import { runIngestion } from '@/lib/ingestion/run-ingestion';
import { createGreenhouseAdapter } from '@/lib/sources/greenhouse/greenhouse-adapter';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import type { NormalizedJob } from '@/lib/sources/types';
import { asFetch, jsonResponse } from '@/test/http';

const RUN_ID = '00000000-0000-4000-8000-0000000000aa';
const OTHER_RUN_ID = '00000000-0000-4000-8000-0000000000bb';
const BOARD = 'acme';
const SOURCE_JOB_ID = '4001';
const STORED_TITLE = 'Old Title';
const PAGE_TITLE = 'Senior Frontend Engineer';
const JOB_URL = 'https://boards.greenhouse.io/acme/jobs/4001';
const NOW = new Date('2026-12-07T11:00:00.000Z');
const DAY_MS = 86_400_000;
const FAILING_SOURCE = 'failing-source';

const pageBody = {
  jobs: [
    {
      id: Number(SOURCE_JOB_ID),
      title: PAGE_TITLE,
      absolute_url: JOB_URL,
      company_name: 'Acme Robotics',
      location: { name: 'Remote - LATAM' },
      content: 'React TypeScript GraphQL Senior Remote LATAM',
    },
  ],
  meta: { total: 1 },
};

const rawPage = (fetchedAt: Date, bodyText = JSON.stringify(pageBody)) => ({
  source: GREENHOUSE_SOURCE_NAME,
  board: BOARD,
  url: `https://boards-api.greenhouse.io/v1/boards/${BOARD}/jobs`,
  httpStatus: 200,
  fetchedAt,
  bodyText,
});

const greenhouseSource = () =>
  createGreenhouseAdapter({
    boardTokens: [BOARD],
    fetch: asFetch(async () => jsonResponse(pageBody)),
  });

describe('readRawRetentionDays', () => {
  it('keeps the default unless a positive integer is set', () => {
    expect(readRawRetentionDays({})).toBe(INGEST_RAW_RETENTION_DAYS);
    expect(
      readRawRetentionDays({ [INGEST_RAW_RETENTION_DAYS_ENV]: '14' }),
    ).toBe(14);
    expect(readRawRetentionDays({ [INGEST_RAW_RETENTION_DAYS_ENV]: '0' })).toBe(
      INGEST_RAW_RETENTION_DAYS,
    );
  });
});

describe('readKeepRawPages', () => {
  it('keeps raw pages only when the env var is true', () => {
    expect(readKeepRawPages({})).toBe(false);
    expect(readKeepRawPages({ [INGEST_KEEP_RAW_PAGES_ENV]: 'true' })).toBe(
      true,
    );
    expect(readKeepRawPages({ [INGEST_KEEP_RAW_PAGES_ENV]: 'false' })).toBe(
      false,
    );
  });
});

describe('saveRawPages', () => {
  it('stores parsed JSON and deletes pages older than the retention window', async () => {
    const db = await createTestDb();
    const repository = createIngestRawPagesRepository(db);
    await repository.insertMany(OTHER_RUN_ID, [
      rawPage(new Date(NOW.getTime() - 31 * DAY_MS)),
      rawPage(new Date(NOW.getTime() - 2 * DAY_MS)),
    ]);

    await saveRawPages(db, {
      runId: RUN_ID,
      pages: [rawPage(NOW)],
      retentionDays: INGEST_RAW_RETENTION_DAYS,
      now: NOW,
    });

    const stored = await repository.listByRunSource(
      RUN_ID,
      GREENHOUSE_SOURCE_NAME,
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]?.body).toEqual(pageBody);
    const kept = await db.ingestRawPage.findMany({
      where: { runId: OTHER_RUN_ID },
    });
    expect(kept).toHaveLength(1);
    expect(kept[0]?.fetchedAt).toEqual(new Date(NOW.getTime() - 2 * DAY_MS));
  });

  it('stores HTML as text', async () => {
    const db = await createTestDb();
    const html = '<html>listing</html>';
    await saveRawPages(db, {
      runId: RUN_ID,
      pages: [rawPage(NOW, html)],
      retentionDays: INGEST_RAW_RETENTION_DAYS,
      now: NOW,
    });

    const [stored] = await createIngestRawPagesRepository(db).listByRunSource(
      RUN_ID,
      GREENHOUSE_SOURCE_NAME,
    );
    expect(stored?.body).toEqual({ text: html });
  });
});

describe('runIngestion raw pages', () => {
  it('stores the greenhouse page after the catalog transaction when asked to keep raw pages', async () => {
    const db = await createTestDb();
    const result = await runIngestion({
      db,
      sources: [greenhouseSource()],
      now: () => NOW,
      keepRawPages: true,
    });

    expect(result.persistedJobs).toBeGreaterThan(0);
    const pages = await db.ingestRawPage.findMany();
    expect(pages).toEqual([
      expect.objectContaining({
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        httpStatus: 200,
        body: pageBody,
      }),
    ]);
  });

  it('clears every raw page, including older runs, when all sources succeed', async () => {
    const db = await createTestDb();
    await createIngestRawPagesRepository(db).insertMany(OTHER_RUN_ID, [
      rawPage(new Date(NOW.getTime() - 2 * DAY_MS)),
    ]);

    await runIngestion({
      db,
      sources: [greenhouseSource()],
      now: () => NOW,
    });

    await expect(db.ingestRawPage.count()).resolves.toBe(0);
  });

  it('keeps the run pages for replay when a source fails', async () => {
    const db = await createTestDb();

    await runIngestion({
      db,
      sources: [
        greenhouseSource(),
        {
          name: FAILING_SOURCE,
          fetchJobs: async () => {
            throw new Error(FAILING_SOURCE);
          },
        },
      ],
      now: () => NOW,
      logger: { info: () => {}, error: () => {} },
    });

    await expect(db.ingestRawPage.count()).resolves.toBe(1);
  });

  it('keeps the catalog when storing raw pages fails', async () => {
    const db = await createTestDb();
    const errors: string[] = [];
    const job: NormalizedJob = {
      source: GREENHOUSE_SOURCE_NAME,
      sourceJobId: SOURCE_JOB_ID,
      company: { name: 'Acme Robotics', websiteUrl: 'https://acme.example' },
      title: PAGE_TITLE,
      url: JOB_URL,
      location: 'Remote LATAM',
      remotePolicy: 'remote',
      description: 'React TypeScript GraphQL Senior Remote LATAM',
      technologies: [],
    };

    const result = await runIngestion({
      db,
      sources: [
        {
          name: GREENHOUSE_SOURCE_NAME,
          fetchJobs: async () => ({ jobs: [job], complete: true }),
        },
      ],
      keepRawPages: true,
      saveRawPages: async () => {
        throw new Error('disk full');
      },
      logger: { info: () => {}, error: (message) => errors.push(message) },
    });

    expect(result.persistedJobs).toBe(1);
    expect(errors).toContain('Raw page store failed: disk full');
  });

  it('drops expired raw pages on a run that fetched nothing', async () => {
    const db = await createTestDb();
    await createIngestRawPagesRepository(db).insertMany(RUN_ID, [
      rawPage(new Date(NOW.getTime() - 31 * DAY_MS)),
    ]);

    await runIngestion({
      db,
      sources: [],
      now: () => NOW,
      rawRetentionDays: INGEST_RAW_RETENTION_DAYS,
    });

    await expect(db.ingestRawPage.count()).resolves.toBe(0);
  });
});

describe('replayStoredRun', () => {
  it('prints field differences and does not write jobs', async () => {
    const db = await createTestDb();
    const company = await createCompaniesRepository(db).create(TEST_COMPANY);
    const jobs = createJobsRepository(db);
    await jobs.create({
      companyId: company.id,
      source: GREENHOUSE_SOURCE_NAME,
      sourceJobId: SOURCE_JOB_ID,
      title: STORED_TITLE,
      url: JOB_URL,
      technologies: ['React'],
    });
    await createIngestRawPagesRepository(db).insertMany(RUN_ID, [rawPage(NOW)]);
    const before = await jobs.findBySourceJobId(
      GREENHOUSE_SOURCE_NAME,
      SOURCE_JOB_ID,
    );

    const report = await replayStoredRun(db, RUN_ID, GREENHOUSE_SOURCE_NAME);

    expect(report).toContain('pages: 1');
    expect(report).toContain('failures: 0');
    expect(report).toContain('normalized: 1');
    expect(report).toContain('changed: 1');
    expect(report).toContain(`changed ${SOURCE_JOB_ID} title`);
    await expect(
      jobs.findBySourceJobId(GREENHOUSE_SOURCE_NAME, SOURCE_JOB_ID),
    ).resolves.toEqual(before);
    expect(await db.ingestRawPage.count()).toBe(1);
  });
});
