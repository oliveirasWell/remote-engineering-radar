# Remote Engineering Radar

Public, automated radar for remote software engineering jobs outside LinkedIn.
Focused on Senior Frontend, Fullstack, React, React Native, AI & ML, and Forward
Deployed roles in Brazil, LATAM, and the Americas.

## Stack

Next.js, React, TypeScript, Tailwind CSS, Prisma, and PostgreSQL (Supabase).
GitHub Actions ingests, normalizes, deduplicates, and scores jobs; Vercel serves the
public report.

## Getting Started

Requires **Node.js 24.21+ (24.x)**, **pnpm 11.22.0**, and **Docker**.

With Docker running:

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

`pnpm dev` starts the local database, applies migrations, and serves the app at
http://localhost:3000. The example environment file includes the local database URLs.

To populate the database:

```bash
pnpm ingest
```

Only remote jobs are saved. Optional settings in [`.env.example`](.env.example) let
you add Greenhouse, Ashby, and Lever boards and raise the GitHub `vagas` boards' API rate
limit with `GITHUB_TOKEN`.

## Commands

| Command          | Purpose                                                         |
| ---------------- | --------------------------------------------------------------- |
| `pnpm build`     | Create a production build                                       |
| `pnpm start`     | Serve the production build                                      |
| `pnpm test`      | Run unit and component tests (no Docker required)               |
| `pnpm check`     | Check formatting, lint, types, tests, and Prisma schema         |
| `pnpm quality`   | Run all checks, build, and dependency/boundary analysis         |
| `pnpm db:dev`    | Create and apply development migrations                         |
| `pnpm db:deploy` | Apply migrations using the migration/direct URL                 |
| `pnpm db:down`   | Stop the local database, keeping its data                       |
| `pnpm db:reset`  | Delete all local database data and recreate the migrated schema |
| `pnpm db:smoke`  | Test migrations in a disposable PostgreSQL container            |

See [`package.json`](package.json) for all scripts.

## Lane email alerts (optional)

The selected focus and country on the home page can be subscribed to by email.
Subscribers confirm their address before joining the Resend segment for the
language of the page they signed up on (`en` or `pt-BR`). That locale is stored
on `newsletter_subscriptions` and is what the digest reads; an unknown value is
sent in English. The scheduled ingest runs at **11:00 UTC (08:00 São Paulo)**;
after a successful scheduled ingest, it emails each subscriber a list of up to
50 new job links in their language, with an unsubscribe link served by this app
(SPEC-047). The digest runs only on that scheduled cron. Push to `main` and a manual
`workflow_dispatch` do not send email (SPEC-040).

Set up your **own dedicated** Resend account, verify a sending domain, and
create two segments used only by this feature: one for English
(`RESEND_SEGMENT_ID`) and one for Portuguese (`RESEND_SEGMENT_ID_PT_BR`). The
sending domain is
`mail.remote-engineering-radar.me` (`remote-engineering-radar.me` uses Vercel
DNS; the Resend records are created separately). The sender is `RESEND_FROM`,
for example `Remote Engineering Radar <digest@mail.remote-engineering-radar.me>`.
Confirmation mail and the daily digest both use it. Sending fails with an
error that names `RESEND_FROM` when that variable is missing.

Configure `RESEND_API_KEY` (server-only) in Vercel, and set `SITE_URL` to the
production origin. Configure **the same key** as a GitHub Actions secret: it also
signs the unsubscribe links, so a different key in Vercel rejects them, and
rotating it invalidates the links in emails already delivered. Set
`RESEND_FROM`, `RESEND_SEGMENT_ID`, `RESEND_SEGMENT_ID_PT_BR`, and `SITE_URL` as
GitHub Actions variables on the `production-ingestion` environment. Also set
both segment ids in Vercel so confirmation and the members API join the right
segment. Without the API key or the English segment, signups fail closed.
Without the Portuguese segment, Portuguese confirmation and any digest that
includes a `pt-BR` subscriber fail closed instead of sending English copy.

Members of the area can subscribe without the public form through the
token-protected `/api/newsletter/members` (SPEC-034). It needs only
`RESEND_API_KEY`, `RESEND_SEGMENT_ID`, and `RESEND_SEGMENT_ID_PT_BR` in Vercel.
Leave `RESEND_FROM` unset in Vercel production so the radar's own signup form
stays hidden and subscriptions stay on the area. The form appears when
`RESEND_FROM` is set, together with the other newsletter settings, and
`NEXT_PUBLIC_AREA_URL` is unset.

Digest and confirmation emails share Resend's transactional allowance, which on
the [Free plan](https://resend.com/pricing) is 100/day and 3,000/month. Above
that Resend refuses the send, so move to a paid plan before the list approaches
100 subscribers. The app caps new confirmations at 80/day. A subscriber with no
new matching jobs gets no email that day. The dispatch is recorded before
sending, so an uncertain send failure requires manual review in Resend rather
than an automatic retry that could duplicate emails.

### Beta verification before production

For a PR preview, configure `DATABASE_URL`, `RESEND_API_KEY`, `RESEND_FROM`,
`RESEND_SEGMENT_ID`, `RESEND_SEGMENT_ID_PT_BR`, and `SITE_URL` **only for the
preview branch** in Vercel. Use a separate beta database and dedicated beta
Resend segments; do not copy production credentials or subscribers. `SITE_URL` must equal the HTTPS origin
used to open the preview, or signup fails closed rather than sending a
confirmation link to production. Apply the Prisma migrations to the beta
database before testing. Test the selected lane and country with an address
you control, confirm the link, and verify its Resend contact and unsubscribe
flow. No daily digest is sent from PR previews; it runs only after a
successful scheduled production ingest. Keep the production GitHub Actions
secret unset until the beta flow has been verified and the PR is approved.

## Documentation

- [Specs](specs/) — feature requirements and technical decisions.
- [Prisma data layer](specs/014-prisma-data-layer.md) — production baseline,
  migration rollout, and rollback instructions.

## Google Analytics

Human page views can be counted with Google Analytics 4. Set
`NEXT_PUBLIC_GA_MEASUREMENT_ID` to a web stream measurement id in Vercel
**Production** only. Leave it unset locally and on preview deployments; the
tag is also skipped unless `VERCEL_ENV` is `production`. Without the variable,
the site renders as usual and loads no Analytics script.

## Custom domain

`SITE_URL` is the canonical origin for metadata, JSON-LD, the sitemap,
`robots.txt`, and newsletter links. Unset, it is
`https://remote-engineering-radar.vercel.app`. To move to
`https://remote-engineering-radar.me`:

1. Add the domain and `www` to the Vercel project, point DNS, and wait until
   both serve HTTPS.
2. Set `SITE_URL=https://remote-engineering-radar.me` in Vercel **Production**
   and redeploy. Redirects are computed at build time.
3. Set the same value as the `SITE_URL` variable of the GitHub
   `production-ingestion` environment, used by the digest.

A `SITE_URL` outside `vercel.app` answers the legacy host and `www` with a 301
to it, keeping path and query. `/api/*` is not redirected, so unsubscribe links
in delivered emails and server-to-server callers keep working; move those
callers to the new origin when convenient.

## Ads

`/ads.txt` is served when `ADSENSE_PUBLISHER_ID` is set (`pub-...` or
`ca-pub-...`) and returns 404 otherwise. Set it in Vercel and redeploy. The site
loads no ad script ([SPEC-038](specs/038-remove-adsense.md)).
