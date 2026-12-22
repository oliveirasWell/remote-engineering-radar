import { RESEND_API_KEY_ENV } from '../constants';
import {
  DIGEST_CONTACT_ID,
  DIGEST_CONTACT_ID_SECOND,
  DIGEST_ORIGIN,
} from '../digest-email/fixtures';
import { contactIdFromToken, unsubscribeUrl } from './unsubscribe-token';

const API_KEY = 'test-api-key';
const OTHER_API_KEY = 'other-api-key';

const urlFor = (contactId: string) =>
  new URL(
    unsubscribeUrl({
      contactId,
      locale: 'pt-BR',
      origin: new URL(DIGEST_ORIGIN),
    }),
  );
const tokenFor = (contactId: string) =>
  urlFor(contactId).searchParams.get('token') ?? '';

beforeEach(() => {
  vi.stubEnv(RESEND_API_KEY_ENV, API_KEY);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it('links to the app and reads back only the signed contact', () => {
  const url = urlFor(DIGEST_CONTACT_ID);

  expect(url.origin).toBe(DIGEST_ORIGIN);
  expect(url.pathname).toBe('/api/newsletter/unsubscribe');
  expect(url.searchParams.get('locale')).toBe('pt-BR');
  expect(url.href).not.toContain(API_KEY);
  expect(contactIdFromToken(tokenFor(DIGEST_CONTACT_ID))).toBe(
    DIGEST_CONTACT_ID,
  );
});

it('rejects a signature moved to another contact', () => {
  const [, signature] = tokenFor(DIGEST_CONTACT_ID).split('.');

  expect(signature).toHaveLength(43);
  expect(
    contactIdFromToken(`${DIGEST_CONTACT_ID_SECOND}.${signature}`),
  ).toBeNull();
});

it('rejects a token signed with another key', () => {
  const token = tokenFor(DIGEST_CONTACT_ID);
  expect(contactIdFromToken(token)).toBe(DIGEST_CONTACT_ID);

  vi.stubEnv(RESEND_API_KEY_ENV, OTHER_API_KEY);
  expect(contactIdFromToken(token)).toBeNull();
});

it.each([null, '', DIGEST_CONTACT_ID, `${DIGEST_CONTACT_ID}.`, 'a.b.c'])(
  'rejects the malformed token %j',
  (token) => {
    expect(contactIdFromToken(token)).toBeNull();
  },
);
