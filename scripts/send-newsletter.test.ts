import type { RootDb } from '../lib/db/client';
import { messagesFor } from '../lib/i18n/messages';
import {
  DIGEST_CONTACT_ID,
  DIGEST_CONTACT_ID_SECOND,
  DIGEST_COUNTRY,
  DIGEST_EMAIL,
  DIGEST_EMAIL_SECOND,
  DIGEST_FOCUS,
  DIGEST_FROM,
  DIGEST_JOBS,
  DIGEST_ORIGIN,
  DIGEST_SEGMENT_EN,
  DIGEST_SEGMENT_PT,
} from '../lib/newsletter/digest-email/fixtures';
import {
  RESEND_API_KEY_ENV,
  RESEND_FROM_ENV,
} from '../lib/newsletter/constants';
import { ResendError, resendRequest } from '../lib/newsletter/resend';
import { SEGMENT_ENV_BY_LOCALE } from '../lib/newsletter/segment-for-locale/segment-for-locale';
import { contactIdFromToken } from '../lib/newsletter/unsubscribe-token/unsubscribe-token';
import { reportNewsletterFailure, sendNewsletter } from './send-newsletter';

vi.mock('../lib/newsletter/resend', async () => {
  const actual = await vi.importActual<
    typeof import('../lib/newsletter/resend')
  >('../lib/newsletter/resend');
  return { ...actual, resendRequest: vi.fn() };
});

type BatchEmail = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
};

const BATCH_PATH = '/emails/batch';
const DATE = '2026-10-28';
const SENT_AT = new Date(`${DATE}T11:00:00Z`);
const JOB = {
  id: DIGEST_JOBS[0].id,
  title: DIGEST_JOBS[0].title,
  company: { name: DIGEST_JOBS[0].companyName },
};
const PT_CONTACT = {
  id: DIGEST_CONTACT_ID,
  email: DIGEST_EMAIL,
  unsubscribed: false,
};
const EN_CONTACT = {
  id: DIGEST_CONTACT_ID_SECOND,
  email: DIGEST_EMAIL_SECOND,
  unsubscribed: false,
};
const PT_SUBSCRIBER = {
  email: DIGEST_EMAIL,
  focus: DIGEST_FOCUS,
  country: DIGEST_COUNTRY as string | null,
  locale: 'pt-BR',
};
const EN_SUBSCRIBER = {
  ...PT_SUBSCRIBER,
  email: DIGEST_EMAIL_SECOND,
  locale: 'en',
};

const mockDb = {
  newsletterDispatch: {
    findUnique: vi.fn(),
    findFirst: vi.fn(async () => null),
    create: vi.fn(async () => ({})),
    update: vi.fn<(input: { data: object }) => Promise<object>>(
      async () => ({}),
    ),
    delete: vi.fn(async () => ({})),
  },
  newsletterSubscription: { findMany: vi.fn() },
  job: { findMany: vi.fn() },
};
const db = mockDb as unknown as RootDb;

const mockResend = ({
  en = [],
  pt = [],
  onBatch,
}: {
  en?: (typeof EN_CONTACT)[];
  pt?: (typeof PT_CONTACT)[];
  onBatch?: (batchNumber: number) => Promise<void>;
}) => {
  const batches: BatchEmail[][] = [];
  vi.mocked(resendRequest).mockImplementation(async (path, options) => {
    if (path === `/segments/${DIGEST_SEGMENT_EN}/contacts`) {
      return { data: en };
    }
    if (path === `/segments/${DIGEST_SEGMENT_PT}/contacts`) {
      return { data: pt };
    }
    if (path !== BATCH_PATH || options?.method !== 'POST') {
      throw new Error(`Unexpected Resend call: ${options?.method} ${path}`);
    }
    expect(mockDb.newsletterDispatch.create).toHaveBeenCalled();
    const emails = options.body as BatchEmail[];
    batches.push(emails);
    const batchNumber = batches.length;
    await onBatch?.(batchNumber);
    return {
      data: emails.map((_, index) => ({ id: `email-${batchNumber}-${index}` })),
    };
  });
  return batches;
};

const manySubscribers = (count: number) => {
  const emails = Array.from(
    { length: count },
    (_, index) => `reader${index}@example.com`,
  );
  mockDb.newsletterSubscription.findMany.mockResolvedValue(
    emails.map((email) => ({ ...EN_SUBSCRIBER, email })),
  );
  return emails.map((email) => ({ ...EN_CONTACT, email }));
};

const recordedIds = () =>
  mockDb.newsletterDispatch.update.mock.calls
    .map(([{ data }]) => (data as { broadcastId?: string }).broadcastId)
    .findLast((ids) => ids !== undefined)
    ?.split(',');
const markedSent = () =>
  mockDb.newsletterDispatch.update.mock.calls.some(
    ([{ data }]) => 'sentAt' in data,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv(RESEND_API_KEY_ENV, 'test-key');
  vi.stubEnv(RESEND_FROM_ENV, DIGEST_FROM);
  vi.stubEnv('SITE_URL', DIGEST_ORIGIN);
  vi.stubEnv(SEGMENT_ENV_BY_LOCALE.en, DIGEST_SEGMENT_EN);
  vi.stubEnv(SEGMENT_ENV_BY_LOCALE['pt-BR'], DIGEST_SEGMENT_PT);
  mockDb.newsletterDispatch.findUnique.mockResolvedValue(null);
  mockDb.newsletterSubscription.findMany.mockResolvedValue([PT_SUBSCRIBER]);
  mockDb.job.findMany.mockResolvedValue([JOB]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it('emails the localized job list with a working one-click unsubscribe', async () => {
  const batches = mockResend({ pt: [PT_CONTACT] });
  const { digest } = messagesFor('pt-BR').newsletter;

  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(1);

  const [[email]] = batches;
  expect(email).toMatchObject({
    from: DIGEST_FROM,
    to: DIGEST_EMAIL,
    subject: digest.subject,
  });
  expect(email.html).toContain(`/pt-BR/jobs/${JOB.id}`);
  expect(email.html).toContain(JOB.title);
  expect(email.html).toContain(JOB.company.name);
  expect(email.text).toContain(
    `/pt-BR/jobs?focus=${DIGEST_FOCUS}&country=${DIGEST_COUNTRY}`,
  );
  expect(email.html).not.toContain('{{{');

  const url = email.headers['List-Unsubscribe'].slice(1, -1);
  expect(email.headers).toEqual({
    'List-Unsubscribe': `<${url}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  });
  expect(contactIdFromToken(new URL(url).searchParams.get('token'))).toBe(
    DIGEST_CONTACT_ID,
  );
  expect(email.text).toContain(url);
  expect(email.html).toContain(url.replaceAll('&', '&amp;'));
});

it('queries up to 50 active jobs for the subscriber lane', async () => {
  mockResend({ pt: [PT_CONTACT] });
  await sendNewsletter(db, SENT_AT, 0);
  expect(mockDb.job.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      take: 50,
      where: expect.objectContaining({
        isActive: true,
        firstSeenAt: { gt: expect.any(Date) },
      }),
    }),
  );
});

it('records the dispatch before sending and the email ids after', async () => {
  mockResend({ pt: [PT_CONTACT] });
  await sendNewsletter(db, SENT_AT, 0);

  expect(mockDb.newsletterDispatch.create).toHaveBeenCalledWith({
    data: { date: DATE, broadcastId: '' },
  });
  expect(recordedIds()).toEqual(['email-1-0']);
  expect(markedSent()).toBe(true);
});

it('never emails a contact that was not confirmed locally', async () => {
  mockResend({ pt: [PT_CONTACT] });
  mockDb.newsletterSubscription.findMany.mockResolvedValueOnce([]);
  await expect(sendNewsletter(db, SENT_AT, 0)).rejects.toThrow(
    'without a confirmed subscription',
  );
  expect(mockDb.newsletterDispatch.create).not.toHaveBeenCalled();
});

it('skips a contact unsubscribed in either segment', async () => {
  const batches = mockResend({
    en: [EN_CONTACT, { ...PT_CONTACT, unsubscribed: true }],
    pt: [PT_CONTACT],
  });
  mockDb.newsletterSubscription.findMany.mockResolvedValue([EN_SUBSCRIBER]);

  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(1);
  expect(mockDb.newsletterSubscription.findMany).toHaveBeenCalledWith({
    where: { email: { in: [DIGEST_EMAIL_SECOND] }, confirmedAt: { not: null } },
  });
  expect(batches.flat().map(({ to }) => to)).toEqual([DIGEST_EMAIL_SECOND]);
});

it('does not send twice on the same day or send an empty digest', async () => {
  const batches = mockResend({ pt: [PT_CONTACT] });
  mockDb.newsletterDispatch.findUnique.mockResolvedValueOnce({ date: DATE });
  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(0);
  expect(resendRequest).not.toHaveBeenCalled();

  mockDb.job.findMany.mockResolvedValueOnce([]);
  expect(await sendNewsletter(db, new Date('2026-10-29T11:00:00Z'), 0)).toBe(0);
  expect(batches).toEqual([]);
  expect(mockDb.newsletterDispatch.create).not.toHaveBeenCalled();
});

it('sends each subscriber their own language and skips one without jobs', async () => {
  const batches = mockResend({ en: [EN_CONTACT], pt: [PT_CONTACT] });
  mockDb.newsletterSubscription.findMany.mockResolvedValue([
    EN_SUBSCRIBER,
    PT_SUBSCRIBER,
  ]);
  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(2);
  expect(batches.flat().map(({ to, subject }) => [to, subject])).toEqual([
    [DIGEST_EMAIL_SECOND, messagesFor('en').newsletter.digest.subject],
    [DIGEST_EMAIL, messagesFor('pt-BR').newsletter.digest.subject],
  ]);

  batches.length = 0;
  mockDb.newsletterSubscription.findMany.mockResolvedValue([
    { ...EN_SUBSCRIBER, country: null },
    PT_SUBSCRIBER,
  ]);
  mockDb.job.findMany.mockResolvedValueOnce([]);
  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(1);
  expect(batches.flat().map(({ to }) => to)).toEqual([DIGEST_EMAIL]);
});

it('splits recipients into batches of at most 100', async () => {
  const contacts = manySubscribers(101);
  const batches = mockResend({ en: contacts });

  expect(await sendNewsletter(db, SENT_AT, 0)).toBe(101);
  expect(batches.map((batch) => batch.length)).toEqual([100, 1]);
  expect(recordedIds()).toHaveLength(101);
});

it('sends the other batches when one is rejected, and stays recorded', async () => {
  const batches = mockResend({
    en: manySubscribers(201),
    onBatch: async (batchNumber) => {
      if (batchNumber === 2) {
        throw new ResendError(422);
      }
    },
  });

  await expect(sendNewsletter(db, SENT_AT, 0)).rejects.toThrow(
    /1 of 3 batches failed.*\(422\)/,
  );
  expect(batches).toHaveLength(3);
  expect(recordedIds()).toHaveLength(101);
  expect(markedSent()).toBe(false);
  expect(mockDb.newsletterDispatch.delete).not.toHaveBeenCalled();
});

it('frees the day when Resend rejected everything, so a re-run can send', async () => {
  mockResend({
    pt: [PT_CONTACT],
    onBatch: () => Promise.reject(new ResendError(422)),
  });
  await expect(sendNewsletter(db, SENT_AT, 0)).rejects.toThrow('(422)');
  expect(mockDb.newsletterDispatch.delete).toHaveBeenCalledWith({
    where: { date: DATE },
  });
});

it.each([new ResendError(500), new TypeError('fetch failed')])(
  'keeps the day recorded after the uncertain failure %s',
  async (failure) => {
    mockResend({
      pt: [PT_CONTACT],
      onBatch: () => Promise.reject(failure),
    });
    await expect(sendNewsletter(db, SENT_AT, 0)).rejects.toThrow(
      failure.message,
    );
    expect(mockDb.newsletterDispatch.create).toHaveBeenCalled();
    expect(mockDb.newsletterDispatch.delete).not.toHaveBeenCalled();
    expect(markedSent()).toBe(false);
  },
);

it('does not send when a Portuguese subscriber has no segment', async () => {
  vi.stubEnv(SEGMENT_ENV_BY_LOCALE['pt-BR'], '');
  mockResend({ en: [PT_CONTACT] });
  await expect(sendNewsletter(db, SENT_AT, 0)).rejects.toThrow(
    SEGMENT_ENV_BY_LOCALE['pt-BR'],
  );
  expect(mockDb.newsletterDispatch.create).not.toHaveBeenCalled();
});

it('falls back to English when the stored locale is unknown', async () => {
  const batches = mockResend({ en: [EN_CONTACT] });
  mockDb.newsletterSubscription.findMany.mockResolvedValue([
    { ...EN_SUBSCRIBER, locale: 'fr' },
  ]);
  await sendNewsletter(db, SENT_AT, 0);
  expect(batches.flat()[0].subject).toBe(
    messagesFor('en').newsletter.digest.subject,
  );
});

describe('reportNewsletterFailure', () => {
  it('reports the failure to Sentry under the newsletter job', () => {
    const captureException = vi.fn();
    const error = new Error('batch failed');

    reportNewsletterFailure(error, captureException);

    expect(captureException).toHaveBeenCalledWith(error, {
      tags: { job: 'newsletter' },
    });
  });
});
