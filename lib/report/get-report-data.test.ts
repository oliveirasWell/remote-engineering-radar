import { getDb } from '@/lib/db/client';
import { createTestDb, disconnectTestDb } from '@/lib/db/test/create-test-db';
import { getCompaniesPageData } from './get-companies-page-data';
import { getJobDetailData, getJobsPageData } from './get-jobs-page-data';
import { logReportError } from './log-report-error';
import { TEST_JOB_ID, TEST_REPORT_ERROR_MESSAGE } from './test-fixtures';

vi.mock('@/lib/db/client', () => ({ getDb: vi.fn() }));
vi.mock('./log-report-error', () => ({ logReportError: vi.fn() }));

const spyOnQuery = (
  db: Awaited<ReturnType<typeof createTestDb>>,
  operation: string,
) => {
  if (operation === 'companies') {
    return vi.spyOn(db.company, 'findMany');
  }
  return operation === 'jobs'
    ? vi.spyOn(db.job, 'findMany')
    : vi.spyOn(db.job, 'findUnique');
};

describe.each([
  {
    operation: 'companies',
    read: () => getCompaniesPageData(),
    empty: {
      companies: [],
      country: undefined,
      focus: undefined,
      updatedAt: null,
    },
  },
  {
    operation: 'jobs',
    read: () => getJobsPageData(),
    empty: { jobs: [], total: 0 },
  },
  {
    operation: 'job detail',
    read: () => getJobDetailData(TEST_JOB_ID),
    empty: { job: null },
  },
])('$operation cached reader failures', ({ operation, read, empty }) => {
  beforeEach(() => {
    vi.mocked(getDb).mockReset();
    vi.mocked(logReportError).mockClear();
  });

  it('logs and rethrows DB acquisition failures rather than returning cacheable error data', async () => {
    const error = new Error(TEST_REPORT_ERROR_MESSAGE);
    vi.mocked(getDb).mockImplementationOnce(() => {
      throw error;
    });

    await expect(read()).rejects.toBe(error);
    expect(logReportError).toHaveBeenCalledExactlyOnceWith(operation, error);
  });

  it('logs and rejects async query failures and can succeed on the next invocation', async () => {
    const db = await createTestDb();
    vi.mocked(getDb).mockReturnValue(db);
    const error = new Error(TEST_REPORT_ERROR_MESSAGE);
    const query = spyOnQuery(db, operation);
    query.mockRejectedValueOnce(error);

    try {
      await expect(read()).rejects.toBe(error);
      expect(logReportError).toHaveBeenCalledExactlyOnceWith(operation, error);
      await expect(read()).resolves.toStrictEqual(empty);
    } finally {
      query.mockRestore();
      await disconnectTestDb(db);
    }
  });
});
