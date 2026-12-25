import { INGESTION_TRANSACTION_TIMEOUT_MS } from '@/lib/ingestion/constants';
import type { IngestionSourceResult } from '@/lib/ingestion/run-ingestion';
import { ASHBY_SOURCE_NAME } from '@/lib/sources/ashby/constants';
import { GETONBRD_SOURCE_NAME } from '@/lib/sources/getonbrd/constants';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import {
  createIngestionDb,
  finishIngest,
  initIngestSentry,
  reportIngestCrash,
  reportIngestionSourceFailures,
} from './ingest';

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  createDb: vi.fn(),
}));

vi.mock('@sentry/node', () => ({
  init: mocks.init,
  captureException: mocks.captureException,
}));

vi.mock('../lib/db/client', () => ({
  createDb: mocks.createDb,
  disconnectDb: vi.fn(),
}));

describe('createIngestionDb', () => {
  it('keeps each statement alive for the ingestion transaction budget', () => {
    createIngestionDb();

    expect(mocks.createDb).toHaveBeenCalledWith(undefined, {
      queryTimeoutMs: INGESTION_TRANSACTION_TIMEOUT_MS,
    });
  });
});

describe('finishIngest', () => {
  const FORBIDDEN_ERROR = 'GetOnBrd request failed (page 1): 403';
  const healthy: IngestionSourceResult = {
    name: GREENHOUSE_SOURCE_NAME,
    fetched: 10,
    persisted: 5,
  };
  const failed = (
    name: string,
    error = FORBIDDEN_ERROR,
  ): IngestionSourceResult => ({ name, fetched: 0, persisted: 0, error });
  const finish = (sources: IngestionSourceResult[], persistedJobs = 5) =>
    finishIngest({ sources, persistedJobs, companiesUpdated: 1 });
  const previousExitCode = process.exitCode;
  const log = vi.spyOn(console, 'log');

  beforeEach(() => {
    process.exitCode = undefined;
    mocks.captureException.mockReset();
    log.mockReset();
  });

  afterEach(() => {
    process.exitCode = previousExitCode;
  });

  afterAll(() => {
    log.mockRestore();
  });

  it('warns about one failed source without failing the run', () => {
    finish([healthy, failed(GETONBRD_SOURCE_NAME)]);

    expect(process.exitCode).toBeUndefined();
    expect(log).toHaveBeenCalledExactlyOnceWith(
      `::warning title=Ingest source degraded::${GETONBRD_SOURCE_NAME} failed: ${FORBIDDEN_ERROR}`,
    );
    expect(mocks.captureException).toHaveBeenCalledOnce();
  });

  it('keeps a multiline error inside one annotation', () => {
    finish([healthy, failed(GETONBRD_SOURCE_NAME, '100%\r\n::error::x')]);

    expect(log).toHaveBeenCalledExactlyOnceWith(
      `::warning title=Ingest source degraded::${GETONBRD_SOURCE_NAME} failed: 100%25%0D%0A::error::x`,
    );
  });

  it('fails the run when more than one source fails', () => {
    finish([healthy, failed(GETONBRD_SOURCE_NAME), failed(ASHBY_SOURCE_NAME)]);

    expect(process.exitCode).toBe(1);
    expect(log).toHaveBeenCalledWith(
      `::error title=Ingest failed::2 sources failed: ${GETONBRD_SOURCE_NAME}, ${ASHBY_SOURCE_NAME}`,
    );
  });

  it.each([
    { scenario: 'no source failed', sources: [healthy] },
    {
      scenario: 'one source failed',
      sources: [healthy, failed(GETONBRD_SOURCE_NAME)],
    },
  ])(
    'fails the run when no jobs were ingested and $scenario',
    ({ sources }) => {
      finish(sources, 0);

      expect(process.exitCode).toBe(1);
      expect(log).toHaveBeenCalledWith(
        '::error title=Ingest failed::No jobs were ingested',
      );
    },
  );

  it('reports failed boards without failing the run', () => {
    finish([
      { ...healthy, failedBoards: [{ board: 'missing', error: 'gone' }] },
    ]);

    expect(process.exitCode).toBeUndefined();
    expect(log).not.toHaveBeenCalled();
    expect(mocks.captureException).toHaveBeenCalledOnce();
  });
});

describe('ingest Sentry reporting', () => {
  beforeEach(() => {
    mocks.init.mockReset();
    mocks.captureException.mockReset();
  });

  it('initializes Sentry only when a DSN is present', () => {
    expect(initIngestSentry({ NODE_ENV: 'test' })).toBe(false);
    expect(mocks.init).not.toHaveBeenCalled();

    expect(
      initIngestSentry({
        SENTRY_DSN: 'https://key@example.com/1',
        NODE_ENV: 'production',
      }),
    ).toBe(true);
    expect(mocks.init).toHaveBeenCalledWith({
      dsn: 'https://key@example.com/1',
      environment: 'production',
      tracesSampleRate: 0,
    });
  });

  it('prefers SENTRY_DSN over NEXT_PUBLIC_SENTRY_DSN', () => {
    initIngestSentry({
      SENTRY_DSN: 'https://private@example.com/1',
      NEXT_PUBLIC_SENTRY_DSN: 'https://public@example.com/2',
      NODE_ENV: 'production',
    });

    expect(mocks.init).toHaveBeenCalledWith(
      expect.objectContaining({ dsn: 'https://private@example.com/1' }),
    );
  });

  it('reports a crashed ingest as a fatal Sentry event', () => {
    const crash = new Error('Query read timeout');

    reportIngestCrash(crash, mocks.captureException);

    expect(mocks.captureException).toHaveBeenCalledWith(crash, {
      level: 'fatal',
      tags: { job: 'ingest' },
      fingerprint: ['ingest-fatal'],
    });
  });

  it('reports each failed source with stable fingerprint tags', () => {
    reportIngestionSourceFailures(
      [
        {
          name: 'getonbrd',
          error: 'GetOnBrd request failed (page 1): 403',
        },
        { name: 'ashby', error: 'Ashby request failed: 500' },
      ],
      mocks.captureException,
    );

    expect(mocks.captureException).toHaveBeenCalledTimes(2);
    expect(mocks.captureException).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        message:
          'Source getonbrd failed: GetOnBrd request failed (page 1): 403',
      }),
      {
        tags: { job: 'ingest', source: 'getonbrd' },
        fingerprint: ['ingest-source-failure', 'getonbrd'],
      },
    );
    expect(mocks.captureException).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        message: 'Source ashby failed: Ashby request failed: 500',
      }),
      {
        tags: { job: 'ingest', source: 'ashby' },
        fingerprint: ['ingest-source-failure', 'ashby'],
      },
    );
  });

  it('groups rate-limited boards into one issue per source', () => {
    reportIngestionSourceFailures(
      [
        { name: 'greenhouse', board: 'canonical', error: '429' },
        { name: 'greenhouse', board: 'monzo', error: '429' },
      ],
      mocks.captureException,
    );

    mocks.captureException.mock.calls.slice(-2).forEach(([, context]) => {
      expect(context.fingerprint).toEqual([
        'ingest-rate-limited',
        'greenhouse',
      ]);
    });
  });

  it('reports a failed board with its source and slug', () => {
    reportIngestionSourceFailures(
      [{ name: 'greenhouse', board: 'canonical', error: '404' }],
      mocks.captureException,
    );

    expect(mocks.captureException).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Source greenhouse board canonical failed: 404',
      }),
      expect.objectContaining({
        tags: { job: 'ingest', source: 'greenhouse' },
      }),
    );
  });
});
