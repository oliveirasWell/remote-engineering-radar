import 'server-only';
import { getDb } from '@/lib/db/client';
import { resendRequest } from './resend';

/** Resend first: the digest reads its flag, so a database failure still stops mail. */
export const unsubscribeEmail = async (email: string) => {
  await resendRequest(`/contacts/${encodeURIComponent(email)}`, {
    method: 'PATCH',
    body: { unsubscribed: true },
  });
  await getDb().newsletterSubscription.updateMany({
    where: { email },
    data: { confirmedAt: null },
  });
};
