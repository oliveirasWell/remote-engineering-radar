import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkInBody, checkInUrl } from './sentry-check-in';

const DSN = 'https://publickey@o1.ingest.sentry.io/42';

describe('sentry check-in', () => {
  it('derives the cron check-in URL from the DSN', () => {
    expect(checkInUrl(DSN)).toBe(
      'https://o1.ingest.sentry.io/api/42/cron/radar-ingest/publickey/',
    );
  });

  it.each([
    ['in_progress', 'in_progress'],
    ['success', 'ok'],
    ['failure', 'error'],
    ['cancelled', 'error'],
  ])('reports the job status %s as %s', (jobStatus, status) => {
    expect(checkInBody(jobStatus).status).toBe(status);
  });

  it('declares the same schedule as the ingest workflow', () => {
    const workflow = readFileSync('.github/workflows/ingest.yml', 'utf8');

    expect(workflow).toContain(
      `cron: '${checkInBody('success').monitor_config.schedule.value}'`,
    );
    expect(checkInBody('success').monitor_config.schedule.value).not.toBe('');
  });
});
