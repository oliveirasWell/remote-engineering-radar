import { pathToFileURL } from 'node:url';

// The free Sentry plan includes one cron monitor; it belongs to the ingest.
const MONITOR_SLUG = 'radar-ingest';
const SCHEDULE = '0 11 * * *';
// GitHub starts scheduled runs hours late.
const CHECK_IN_MARGIN_MINUTES = 720;
const MAX_RUNTIME_MINUTES = 40;

export const checkInUrl = (dsn: string): string => {
  const { protocol, username, host, pathname } = new URL(dsn);
  return `${protocol}//${host}/api${pathname}/cron/${MONITOR_SLUG}/${username}/`;
};

const STATUS_BY_JOB_STATUS: Record<string, string> = {
  in_progress: 'in_progress',
  success: 'ok',
};

export const checkInBody = (jobStatus: string) => ({
  status: STATUS_BY_JOB_STATUS[jobStatus] ?? 'error',
  monitor_config: {
    schedule: { type: 'crontab', value: SCHEDULE },
    checkin_margin: CHECK_IN_MARGIN_MINUTES,
    max_runtime: MAX_RUNTIME_MINUTES,
  },
});

const checkIn = async (): Promise<void> => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    console.log('Sentry check-in skipped: no SENTRY_DSN');
    return;
  }
  const response = await fetch(checkInUrl(dsn), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(checkInBody(process.argv[2] ?? '')),
  });
  console.log(`Sentry check-in: ${response.status}`);
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  checkIn().catch(() => {
    console.error('Sentry check-in failed');
    process.exitCode = 1;
  });
}
