# Daily digest as batch emails

## Problem

The digest stored each subscriber's job list in the Resend contact property
`daily_jobs_html` and sent one broadcast per language. Resend rejects a
property over 2048 bytes, so 6 to 8 jobs failed the whole run with a `422`.
The error text was hidden, and `continue-on-error` kept the run green.

## Sending

- Each subscriber gets their own email through `POST /emails/batch`, up to 100
  emails per request, paced by `RESEND_MIN_INTERVAL_MS`. There are no
  broadcasts and no contact properties.
- The body is a plain list of up to 50 jobs (`DIGEST_JOB_LIMIT`): linked title
  and company, then the lane link. It is rendered in the subscription's locale.
- A subscriber with no new job in their lane gets no email that day.
- Recipients still come from the Resend segments. A contact marked unsubscribed
  in any of them is skipped, and an active contact without a confirmed local
  subscription stops the run.
- Batch validation stays on Resend's default, strict: one invalid email rejects
  its whole batch and sends none of it. The outcome of a batch is therefore
  always all or nothing. Permissive validation would leave a batch half sent.

## Dispatch record

`newsletter_dispatches` keeps one row per UTC day. No migration is needed.

| Moment                           | Row                                               |
| -------------------------------- | ------------------------------------------------- |
| Before the first batch           | created, `broadcast_id` empty                     |
| After each accepted batch        | `broadcast_id` = email ids so far, comma-joined   |
| All batches accepted             | `sent_at` set                                     |
| Some batches failed              | kept without `sent_at`; the others are still sent |
| Any timeout or `5xx`             | kept without `sent_at`; review it in Resend       |
| Every batch refused with a `4xx` | deleted, so the job can be re-run the same day    |

A kept row blocks another send that day, so nobody gets the digest twice. The
next day's digest looks back to the last `sent_at`, so after a partial failure
the people who did get the email see those jobs again.

## Unsubscribe

Resend only fills `{{{RESEND_UNSUBSCRIBE_URL}}}` in broadcasts, so the app
serves the link: `/api/newsletter/unsubscribe?locale=…&token=…`.

- The token is the opaque Resend contact id and its HMAC-SHA256, keyed by
  `RESEND_API_KEY`. It holds no address and cannot be forged or enumerated.
- `GET` shows a confirmation button and changes nothing, because mail scanners
  open links. `POST` marks the contact unsubscribed in Resend, then clears
  `confirmedAt`, the same as the members API (SPEC-034).
- Every email has `List-Unsubscribe` and `List-Unsubscribe-Post`, so mail
  clients can use the same `POST` for one-click unsubscribe (RFC 8058).
- `RESEND_API_KEY` must be the same in GitHub Actions and Vercel. Rotating it
  invalidates the links in emails already delivered.

## Errors

`ResendError` includes Resend's error `name` and `message`. Any word holding an
address or the API key is replaced with `[redacted]`.

## Known debt

- `GET /segments/:id/contacts` returns every contact today. From 2027-03-09
  Resend returns 100 by default, so the reader must paginate before then.
- The Free plan allows 100 transactional emails a day, confirmations included.

## Sign-ups that never confirm

Each ingest run deletes sign-ups that never confirmed and have not changed in
7 days. Confirmed and unsubscribed rows stay.
