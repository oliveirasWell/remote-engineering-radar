import { getDb } from '@/lib/db/client';
import { messagesFor } from '@/lib/i18n/messages';
import { RESEND_API_KEY_ENV } from '@/lib/newsletter/constants';
import {
  DIGEST_CONTACT_ID,
  DIGEST_EMAIL,
  DIGEST_ORIGIN,
} from '@/lib/newsletter/digest-email/fixtures';
import { ResendError, resendRequest } from '@/lib/newsletter/resend';
import { unsubscribeUrl } from '@/lib/newsletter/unsubscribe-token/unsubscribe-token';
import { GET, POST } from './route';

vi.mock('@/lib/db/client', () => ({ getDb: vi.fn() }));
vi.mock('@/lib/newsletter/resend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/newsletter/resend')>()),
  resendRequest: vi.fn(),
}));

const FORGED_URL = `${DIGEST_ORIGIN}/api/newsletter/unsubscribe?token=${DIGEST_CONTACT_ID}.${'a'.repeat(43)}`;
const COPY = messagesFor('pt-BR').newsletter.unsubscribePage;
const db = {
  newsletterSubscription: { updateMany: vi.fn(async () => ({ count: 1 })) },
};

const link = () =>
  unsubscribeUrl({
    contactId: DIGEST_CONTACT_ID,
    locale: 'pt-BR',
    origin: new URL(DIGEST_ORIGIN),
  });
const oneClick = (url: string) =>
  POST(
    new Request(url, {
      method: 'POST',
      body: new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv(RESEND_API_KEY_ENV, 'test-api-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(getDb).mockReturnValue(db as never);
  vi.mocked(resendRequest).mockResolvedValue({
    id: DIGEST_CONTACT_ID,
    email: DIGEST_EMAIL,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it('asks for confirmation on GET, so a link scanner unsubscribes nobody', async () => {
  const response = await GET(new Request(link()));
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(html).toContain('<html lang="pt-BR">');
  expect(html).toContain('method="post"');
  expect(html).toContain(COPY.submit);
  expect(resendRequest).not.toHaveBeenCalled();
  expect(getDb).not.toHaveBeenCalled();
});

it('unsubscribes on a one-click POST, in Resend before the database', async () => {
  const response = await oneClick(link());

  expect(response.status).toBe(200);
  expect(await response.text()).toContain(COPY.done);
  expect(resendRequest).toHaveBeenCalledWith(`/contacts/${DIGEST_CONTACT_ID}`);
  expect(resendRequest).toHaveBeenLastCalledWith(
    `/contacts/${encodeURIComponent(DIGEST_EMAIL)}`,
    { method: 'PATCH', body: { unsubscribed: true } },
  );
  expect(db.newsletterSubscription.updateMany).toHaveBeenCalledWith({
    where: { email: DIGEST_EMAIL },
    data: { confirmedAt: null },
  });
});

it.each([
  ['GET', () => GET(new Request(FORGED_URL))],
  ['POST', () => oneClick(FORGED_URL)],
])('rejects a forged token on %s without touching data', async (_, send) => {
  expect((await send()).status).toBe(400);
  expect(resendRequest).not.toHaveBeenCalled();
  expect(getDb).not.toHaveBeenCalled();
});

it('treats a contact deleted from Resend as already unsubscribed', async () => {
  vi.mocked(resendRequest).mockRejectedValueOnce(new ResendError(404));

  expect((await oneClick(link())).status).toBe(200);
  expect(getDb).not.toHaveBeenCalled();
});

it('answers 503 without the address when Resend fails', async () => {
  vi.mocked(resendRequest)
    .mockResolvedValueOnce({ id: DIGEST_CONTACT_ID, email: DIGEST_EMAIL })
    .mockRejectedValueOnce(new ResendError(500));
  const response = await oneClick(link());

  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain(DIGEST_EMAIL);
  expect(db.newsletterSubscription.updateMany).not.toHaveBeenCalled();
});
