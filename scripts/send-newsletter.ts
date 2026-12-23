import { pathToFileURL } from 'node:url';
import * as Sentry from '@sentry/node';
import { createDb, disconnectDb, type RootDb } from '../lib/db/client';
import { countryFilter } from '../lib/db/repositories/country-filter';
import { focusFilter } from '../lib/db/repositories/focus-filter';
import type { Locale } from '../lib/i18n/messages';
import {
  REMOTE_POLICY_REMOTE,
  type JobCountrySlug,
  type JobFocusSlug,
} from '../lib/jobs/constants';
import {
  DIGEST_BATCH_SIZE,
  DIGEST_JOB_LIMIT,
  DIGEST_LOOKBACK_MS,
  RESEND_MIN_INTERVAL_MS,
} from '../lib/newsletter/constants';
import { renderSubscriberDigest } from '../lib/newsletter/digest-email/digest-email';
import { pacedResendRequest } from '../lib/newsletter/paced-request';
import {
  pauseResend,
  ResendError,
  resendConfig,
} from '../lib/newsletter/resend';
import { initIngestSentry, SENTRY_FLUSH_TIMEOUT_MS } from './ingest';
import {
  configuredSegmentIds,
  digestLocale,
  segmentIdForLocale,
} from '../lib/newsletter/segment-for-locale/segment-for-locale';
import { unsubscribeUrl } from '../lib/newsletter/unsubscribe-token/unsubscribe-token';
import { siteOrigin } from '../lib/seo/site-origin/site-origin';

type Contact = { id: string; email: string; unsubscribed: boolean };
type JobSummary = { id: string; title: string; company: { name: string } };
type Subscriber = {
  email: string;
  focus: string | null;
  country: string | null;
  locale: string;
};
type PlannedRecipient = Subscriber & {
  contactId: string;
  locale: Locale;
  jobs: JobSummary[];
};
type DigestMessage = ReturnType<typeof digestMessage>;

/** Contacts still subscribed in every segment that lists them, by address. */
const loadActiveContacts = async (paceMs: number) => {
  const contacts = await configuredSegmentIds().reduce(
    async (previous, segmentId) => {
      const soFar = await previous;
      const page = await pacedResendRequest<{ data: Contact[] }>(
        paceMs,
        `/segments/${segmentId}/contacts`,
      );
      return [...soFar, ...page.data];
    },
    Promise.resolve([] as Contact[]),
  );
  const unsubscribed = new Set(
    contacts
      .filter((contact) => contact.unsubscribed)
      .map(({ email }) => email),
  );
  return new Map(
    contacts
      .filter(({ email }) => !unsubscribed.has(email))
      .map(({ id, email }) => [email, id]),
  );
};

const confirmedSubscribers = async (
  db: RootDb,
  contactIds: Map<string, string>,
) => {
  if (contactIds.size === 0) {
    return [];
  }
  const subscribers = await db.newsletterSubscription.findMany({
    where: {
      email: { in: [...contactIds.keys()] },
      confirmedAt: { not: null },
    },
  });
  // These segments must be exclusive to this feature: no unverified contact
  // gets a digest.
  if (subscribers.length !== contactIds.size) {
    throw new Error(
      'Newsletter segment has a contact without a confirmed subscription',
    );
  }
  return subscribers;
};

const loadJobs = (
  db: RootDb,
  focus: string,
  country: string | null,
  since: Date,
) =>
  db.job.findMany({
    where: {
      isActive: true,
      remotePolicy: REMOTE_POLICY_REMOTE,
      firstSeenAt: { gt: since },
      AND: [
        focusFilter(focus as JobFocusSlug),
        countryFilter((country ?? undefined) as JobCountrySlug | undefined),
      ],
    },
    select: {
      id: true,
      title: true,
      company: { select: { name: true } },
    },
    orderBy: { firstSeenAt: 'desc' },
    take: DIGEST_JOB_LIMIT,
  });

const jobsForScope = (
  db: RootDb,
  cache: Map<string, Promise<JobSummary[]>>,
  subscriber: Pick<Subscriber, 'focus' | 'country'>,
  since: Date,
) => {
  if (!subscriber.focus) {
    return Promise.resolve([]);
  }
  const scope = `${subscriber.focus}:${subscriber.country ?? ''}`;
  const cached = cache.get(scope);
  if (cached) {
    return cached;
  }
  const query = loadJobs(db, subscriber.focus, subscriber.country, since);
  cache.set(scope, query);
  return query;
};

/** Subscribers whose lane has no new job get no email that day. */
const planRecipients = async (
  db: RootDb,
  subscribers: Subscriber[],
  contactIds: Map<string, string>,
  since: Date,
): Promise<PlannedRecipient[]> => {
  const jobsByScope = new Map<string, Promise<JobSummary[]>>();
  const planned = await Promise.all(
    subscribers.map(async (subscriber) => ({
      ...subscriber,
      contactId: contactIds.get(subscriber.email) as string,
      locale: digestLocale(subscriber.locale),
      jobs: await jobsForScope(db, jobsByScope, subscriber, since),
    })),
  );
  return planned.filter(({ jobs }) => jobs.length > 0);
};

const digestMessage = (
  { email, contactId, locale, focus, country, jobs }: PlannedRecipient,
  { from, origin, sentAt }: { from: string; origin: URL; sentAt: Date },
) => {
  const url = unsubscribeUrl({ contactId, locale, origin });
  return {
    from,
    to: email,
    ...renderSubscriberDigest({
      locale,
      origin,
      sentAt,
      focus,
      country,
      unsubscribeUrl: url,
      jobs: jobs.map(({ id, title, company }) => ({
        id,
        title,
        companyName: company.name,
      })),
    }),
    headers: {
      'List-Unsubscribe': `<${url}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
};

const toBatches = (messages: DigestMessage[]) =>
  Array.from(
    { length: Math.ceil(messages.length / DIGEST_BATCH_SIZE) },
    (_, index) =>
      messages.slice(
        index * DIGEST_BATCH_SIZE,
        (index + 1) * DIGEST_BATCH_SIZE,
      ),
  );

const sendBatch = async (messages: DigestMessage[], paceMs: number) => {
  try {
    const { data } = await pacedResendRequest<{ data: { id: string }[] }>(
      paceMs,
      '/emails/batch',
      { method: 'POST', body: messages },
    );
    return { ids: data.map(({ id }) => id) };
  } catch (error) {
    await pauseResend(paceMs);
    return { ids: [], error };
  }
};

/** Resend refused the request, as opposed to a timeout or a 5xx. */
const isRejection = (error: unknown) =>
  error instanceof ResendError && error.status < 500;

/**
 * Resend's default batch validation is strict: one invalid email rejects the
 * whole batch and sends none of it. Batches are independent, so a failed one
 * does not stop the rest.
 */
const sendBatches = async (
  db: RootDb,
  date: string,
  batches: DigestMessage[][],
  paceMs: number,
) => {
  const ids: string[] = [];
  const errors: unknown[] = [];
  for (const batch of batches) {
    const result = await sendBatch(batch, paceMs);
    if (result.error) {
      errors.push(result.error);
    } else {
      ids.push(...result.ids);
      await db.newsletterDispatch.update({
        where: { date },
        data: { broadcastId: ids.join(',') },
      });
    }
  }
  if (errors.length === 0) {
    return;
  }
  if (errors.length === batches.length && errors.every(isRejection)) {
    await db.newsletterDispatch.delete({ where: { date } });
  }
  const reasons = errors.map((error) =>
    error instanceof Error ? error.message : 'Error',
  );
  throw new Error(
    `${errors.length} of ${batches.length} batches failed: ${[...new Set(reasons)].join('; ')}`,
  );
};

export const sendNewsletter = async (
  db: RootDb,
  now = new Date(),
  paceMs = RESEND_MIN_INTERVAL_MS,
) => {
  const date = now.toISOString().slice(0, 10);
  if (await db.newsletterDispatch.findUnique({ where: { date } })) {
    return 0;
  }
  const { from } = resendConfig();
  const origin = siteOrigin();
  const contactIds = await loadActiveContacts(paceMs);
  const subscribers = await confirmedSubscribers(db, contactIds);
  const previous = await db.newsletterDispatch.findFirst({
    where: { sentAt: { not: null } },
    orderBy: { sentAt: 'desc' },
  });
  const since =
    previous?.sentAt ?? new Date(now.getTime() - DIGEST_LOOKBACK_MS);
  const planned = await planRecipients(db, subscribers, contactIds, since);
  if (planned.length === 0) {
    return 0;
  }
  // A missing segment id would hide that language's other contacts.
  planned.forEach(({ locale }) => {
    segmentIdForLocale(locale);
  });
  const batches = toBatches(
    planned.map((recipient) =>
      digestMessage(recipient, { from, origin, sentAt: now }),
    ),
  );
  // Recorded before sending: after an uncertain failure the day stays taken,
  // so nothing retries it into duplicate emails. Inspect it in Resend.
  await db.newsletterDispatch.create({ data: { date, broadcastId: '' } });
  await sendBatches(db, date, batches, paceMs);
  await db.newsletterDispatch.update({
    where: { date },
    data: { sentAt: new Date() },
  });
  return planned.length;
};

export const reportNewsletterFailure = (
  error: unknown,
  captureException: typeof Sentry.captureException = Sentry.captureException,
): void => {
  captureException(error, { tags: { job: 'newsletter' } });
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const sentryEnabled = initIngestSentry();
  const db = createDb();
  sendNewsletter(db)
    .then((count) => console.log(`Newsletter: ${count} emails`))
    .catch((error) => {
      console.error(
        'Newsletter failed:',
        error instanceof Error ? error.message : 'Error',
      );
      reportNewsletterFailure(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await disconnectDb(db);
      if (sentryEnabled) {
        await Sentry.flush(SENTRY_FLUSH_TIMEOUT_MS);
      }
    });
}
