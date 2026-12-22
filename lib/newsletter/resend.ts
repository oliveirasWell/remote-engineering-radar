import 'server-only';
import {
  RESEND_API_KEY_ENV,
  RESEND_FROM_ENV,
  RESEND_SEGMENT_ID_ENV,
  newsletterRequiresMessage,
} from './constants';

const API = 'https://api.resend.com';
const SENDING_ENV = [
  RESEND_API_KEY_ENV,
  RESEND_FROM_ENV,
  RESEND_SEGMENT_ID_ENV,
] as const;

const readEnv = (name: string) => process.env[name]?.trim() ?? '';

export class ResendError extends Error {
  constructor(
    readonly status: number,
    detail = '',
  ) {
    super(`Resend request failed (${status})${detail && `: ${detail}`}`);
  }
}

export const resendApiKey = () => {
  const key = readEnv(RESEND_API_KEY_ENV);
  if (key === '') {
    throw new Error(newsletterRequiresMessage([RESEND_API_KEY_ENV]));
  }
  return key;
};

const REDACTED = '[redacted]';
const ERROR_DETAIL_MAX_LENGTH = 300;

/**
 * Drops every word that could hold an address or the key. Joining on spaces
 * keeps the detail on one line, so it cannot inject a CI log command.
 */
const redact = (value: string, key: string) =>
  value
    .split(/\s+/)
    .map((word) =>
      ['@', '%40', key].some((secret) => word.includes(secret))
        ? REDACTED
        : word,
    )
    .join(' ')
    .slice(0, ERROR_DETAIL_MAX_LENGTH);

const errorDetail = async (response: Response, key: string) => {
  const body = (await response.json().catch(() => null)) as {
    name?: unknown;
    message?: unknown;
  } | null;
  return [body?.name, body?.message]
    .filter((part) => typeof part === 'string')
    .map((part) => redact(part, key))
    .join(': ');
};

export const resendConfig = () => {
  const key = readEnv(RESEND_API_KEY_ENV);
  const from = readEnv(RESEND_FROM_ENV);
  const segmentId = readEnv(RESEND_SEGMENT_ID_ENV);
  const configured = {
    [RESEND_API_KEY_ENV]: key,
    [RESEND_FROM_ENV]: from,
    [RESEND_SEGMENT_ID_ENV]: segmentId,
  };
  const missing = SENDING_ENV.filter((name) => configured[name] === '');
  if (missing.length > 0) {
    throw new Error(newsletterRequiresMessage(missing));
  }
  return { key, from, segmentId };
};

export const resendRequest = async <T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> => {
  const key = resendApiKey();
  const response = await fetch(`${API}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ResendError(response.status, await errorDetail(response, key));
  }
  return (await response.json()) as T;
};

export const pauseResend = (paceMs: number) =>
  paceMs > 0
    ? new Promise((resolve) => {
        setTimeout(resolve, paceMs);
      })
    : Promise.resolve();
