import { messagesFor, type Locale } from '@/lib/i18n/messages';
import { PRIVATE_PAGE_HEADERS } from '@/lib/newsletter/constants';
import { ResendError, resendRequest } from '@/lib/newsletter/resend';
import { digestLocale } from '@/lib/newsletter/segment-for-locale/segment-for-locale';
import { normalizeEmail } from '@/lib/newsletter/subscription-input';
import { unsubscribeEmail } from '@/lib/newsletter/unsubscribe-email';
import { contactIdFromToken } from '@/lib/newsletter/unsubscribe-token/unsubscribe-token';

type PageCopy = ReturnType<typeof messagesFor>['newsletter']['unsubscribePage'];

const page = (locale: Locale, text: string, status = 200, form = '') =>
  new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${text}</title><main><h1>${text}</h1>${form}</main></html>`,
    {
      status,
      headers: {
        ...PRIVATE_PAGE_HEADERS,
        'Content-Type': 'text/html; charset=utf-8',
      },
    },
  );

const withContact = async (
  request: Request,
  respond: (
    contactId: string,
    locale: Locale,
    copy: PageCopy,
  ) => Response | Promise<Response>,
) => {
  const { searchParams } = new URL(request.url);
  const locale = digestLocale(searchParams.get('locale'));
  const copy = messagesFor(locale).newsletter.unsubscribePage;
  try {
    const contactId = contactIdFromToken(searchParams.get('token'));
    return contactId
      ? await respond(contactId, locale, copy)
      : page(locale, copy.invalid, 400);
  } catch (error) {
    console.error(
      'Newsletter unsubscribe failed',
      error instanceof Error ? error.name : 'Error',
    );
    return page(locale, copy.unavailable, 503);
  }
};

const contactEmail = async (contactId: string) => {
  try {
    const { email } = await resendRequest<{ email: string }>(
      `/contacts/${contactId}`,
    );
    return email;
  } catch (error) {
    // A deleted contact is in no segment, so it already gets no digest.
    if (error instanceof ResendError && error.status === 404) {
      return null;
    }
    throw error;
  }
};

/** Mail scanners open every link, so GET only asks. The form posts to this URL. */
export const GET = (request: Request) =>
  withContact(request, (_contactId, locale, copy) =>
    page(
      locale,
      copy.title,
      200,
      `<form method="post"><button type="submit">${copy.submit}</button></form>`,
    ),
  );

/** Serves the form and RFC 8058 one-click requests from mail clients. */
export const POST = (request: Request) =>
  withContact(request, async (contactId, locale, copy) => {
    const email = await contactEmail(contactId);
    if (email) {
      await unsubscribeEmail(normalizeEmail(email));
    }
    return page(locale, copy.done);
  });
