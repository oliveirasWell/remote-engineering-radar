import { FRONTENDBR_SOURCE_NAME } from '@/lib/sources/frontendbr/constants';
import { JOBICY_SOURCE_NAME } from '@/lib/sources/jobicy/constants';
import { JOOBLE_SOURCE_NAME } from '@/lib/sources/jooble/constants';
import { QUAVE_SOURCE_NAME } from '@/lib/sources/quave/constants';

/**
 * These providers rate-limit by caller. They share one in-flight request
 * inside the source pool. Their own page loops stay sequential.
 */
export const RATE_LIMITED_SOURCE_NAMES = [
  JOBICY_SOURCE_NAME,
  JOOBLE_SOURCE_NAME,
  FRONTENDBR_SOURCE_NAME,
  QUAVE_SOURCE_NAME,
] as const;

const rateLimitedSources: ReadonlySet<string> = new Set(
  RATE_LIMITED_SOURCE_NAMES,
);

export const isRateLimitedSource = (source: string): boolean =>
  rateLimitedSources.has(source);
