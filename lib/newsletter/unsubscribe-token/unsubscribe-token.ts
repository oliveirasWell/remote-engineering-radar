import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Locale } from '@/lib/i18n/messages';
import { resendApiKey } from '../resend';

const UNSUBSCRIBE_PATH = '/api/newsletter/unsubscribe';
const SIGNATURE_CONTEXT = 'newsletter-unsubscribe';
const TOKEN_PATTERN = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/;

// The sender (GitHub Actions) and the route (Vercel) already share the Resend
// key, so signing with it needs no extra secret. Rotating the key invalidates
// the links in emails already delivered.
const sign = (contactId: string) =>
  createHmac('sha256', resendApiKey())
    .update(`${SIGNATURE_CONTEXT}:${contactId}`)
    .digest('base64url');

/** Carries the opaque Resend contact id, never the address. */
export const unsubscribeUrl = ({
  contactId,
  locale,
  origin,
}: {
  contactId: string;
  locale: Locale;
  origin: URL;
}): string => {
  const url = new URL(UNSUBSCRIBE_PATH, origin);
  url.searchParams.set('locale', locale);
  url.searchParams.set('token', `${contactId}.${sign(contactId)}`);
  return url.toString();
};

export const contactIdFromToken = (token: string | null): string | null => {
  const [, contactId, signature] = token?.match(TOKEN_PATTERN) ?? [];
  if (!contactId || !signature) {
    return null;
  }
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(contactId)))
    ? contactId
    : null;
};
