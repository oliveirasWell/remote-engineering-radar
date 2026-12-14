# SPEC-043 — Social distribution: Instagram automation, link in bio, attribution, LinkedIn

**Status: open. Spec only.** Nothing here is implemented. No accounts, apps,
tokens or migrations exist for this work yet. Four implementation PRs follow
the phases in [Phases](#9-phases-and-milestones). Each PR follows the repo's
RED → GREEN → REFACTOR protocol.

Builds on: SPEC-008 (dedupe), SPEC-014 (GA4, Sentry), SPEC-015 Part 2
(measure first), SPEC-021 (localized URLs), SPEC-022/023/035 (lanes),
SPEC-029/042 (design system), SPEC-036 (Himalayas last), SPEC-039 (Jooble),
SPEC-040 (newsletter sender), and PR #40 (`app/opengraph-image.jpg`, the
existing share card).

---

## 1. Goal, non-goals, success metrics

### Goal

Send more people to the radar's remote job listings through two official
channels that look professional:

1. An **Instagram** professional account that publishes job cards and
   digests automatically through Meta's official content publishing API,
   with a human approval gate until the output has been trusted.
2. A **LinkedIn company page**, "Remote Engineering Radar", fed by
   ready-to-post content that Wellington publishes by hand. The page is
   automated later only if LinkedIn approves API access.

Both channels point at one first-party **link-in-bio page** on the site. A
first-party **attribution** layer shows which post, channel and job led to a
job view, an outbound apply click, or a newsletter sign-up.

The public site is `https://remote-engineering-radar.vercel.app`.
`remote-engineering-radar.me` is **email-only** (Resend, SPEC-040). It is not
used for the site, the bio link, or any URL in this spec.

### Non-goals

- Growth tactics that break platform terms: follow/unfollow, mass following,
  DM automation, engagement pods, scraping, unofficial APIs, buying followers.
  See [§4](#4-explicitly-out-of-scope-growth-hacks).
- Automated posting to anyone's **personal** profile, including Wellington's.
- Paid promotion (boosted posts, ads) or any paid scheduler or tool.
- A new analytics vendor. This spec extends GA4, Sentry and the existing
  `/api/job-clicks` counter.
- LLM-written captions. Captions come from templates in MVP (see
  [Risks](#11-risks-and-mitigations)).
- Salary content. The catalog has **no salary field** (see
  [Background](#background-what-exists-today)).

### Success metrics

These are hypotheses. The first 8 weeks after Phase 1 set the baseline. The
targets are reviewed then and are not commitments.

| Metric                                 | Source                                     | 8-week target (hypothesis) |
| -------------------------------------- | ------------------------------------------ | -------------------------- |
| Sessions from `utm_source=instagram`   | GA4 (when configured)                      | ≥ 300 / month              |
| `link_in_bio_view`                     | `attribution_daily_counts`                 | ≥ 10 / day                 |
| Apply clicks with a social first touch | `attribution_daily_counts` (`apply_click`) | ≥ 3 / day                  |
| Click-through, bio view → job or apply | same table                                 | ≥ 25 %                     |
| Instagram followers                    | Insights API, Phase 2 (manual before)      | 500                        |
| Posts published on schedule            | `social_posts`                             | ≥ 95 % of planned slots    |
| Duplicate job posted                   | `social_post_items` unique index           | 0, by construction         |
| Card or caption errors reported        | Manual review log                          | 0 after approval-mode exit |

### Background: what exists today

Verified in the code on `main` at `aabaf85`:

- **Ingest** runs in GitHub Actions, `.github/workflows/ingest.yml`, cron
  `0 11 * * *` (08:00 São Paulo), environment `production-ingestion`,
  `timeout-minutes: 35`. The same workflow runs `pnpm db:deploy`,
  `pnpm ingest`, `pnpm ingest:quality`, `pnpm metrics:sources` and
  `pnpm newsletter:send`. Push to `main` and `workflow_dispatch` also ingest,
  and they do not send the digest. **There is no Vercel cron and no
  `vercel.json`.** Vercel only serves the site.
- **Job model** (`prisma/schema.prisma`, `model Job` → table `jobs`):
  `id`, `companyId`, `source`, `sourceJobId`, `title`, `url`, `location`,
  `remotePolicy`, `description`, `technologies` (JSONB array, ordered by
  prominence per SPEC-015 Part 1), `geographies`, `countries`, `roleFocus`
  (the lane), `seniority`, `score` (0–100), `postedAt`, `firstSeenAt`,
  `lastSeenAt`, `isActive`, `clickCount`, `contentHash`. `Company` has
  `name`, `slug`, `logoUrl`, `kind` (`product` | `consultancy` | `staffing`,
  `lib/companies/constants.ts`). **No salary column exists**, and no adapter
  normalizes compensation (`NormalizedJob` in `lib/sources/types.ts` has no
  salary field).
- **Lanes**: `roleFocus` holds one lane value from
  `lib/classification/constants.ts`: `react`, `platform`, `mobile`,
  `product`, `annotation`, `recruiting` (plus `software`). Public focus slugs
  map onto them in `lib/db/repositories/focus-filter.ts`
  (`engineering` → `react`, `cloud-ops` → `platform`, …).
  `JOB_FOCUS_FILTER_OPTIONS` is in `lib/jobs/constants.ts`.
- **Seniority** values: `JOB_SENIORITY_LEVELS` in
  `lib/classification/constants.ts` (`senior`, `staff`, `principal`, `mid`,
  `junior`; weights in `lib/scoring/constants.ts`).
- **Dedupe** (SPEC-008): `deduplicateJobs` in
  `lib/deduplication/deduplicate-jobs.ts` merges by `source::sourceJobId`
  and then by a strong cross-source key built from `normalizeCompanyName`,
  `normalizeJobTitle` and `normalizeUrl` (`lib/deduplication/normalize.ts`).
  That runs **within one ingest run**. Across runs, rows are unique on
  `(source, source_job_id)`. The same role can therefore exist as two rows if
  two sources list it on different days. SPEC-036's
  `deactivateHimalayasTwins` retires Himalayas copies by company plus
  normalized title. Social dedupe must not rely on the job id alone (see
  [§2.4](#24-job-selection-rules)).
- **Sources** (`scripts/ingest.ts`): Greenhouse, Ashby, Lever (direct ATS
  boards), GetOnBrd, Hacker News, Jobicy, FrontendBR, Quave, Y Combinator,
  Jooble (when `JOOBLE_API_KEY` is set) and Himalayas (last). Source name
  constants live in `lib/sources/<name>/constants.ts`, for example
  `GREENHOUSE_SOURCE_NAME`.
- **Analytics today**:
  - GA4, page views only. `components/observability/GoogleAnalytics/` loads
    gtag only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set **and**
    `VERCEL_ENV === 'production'`. No custom events are sent.
  - Sentry (`sentry.server.config.ts`, `sentry.edge.config.ts`,
    `instrumentation-client.ts`; the ingest CLI reads `SENTRY_DSN`).
  - **Vercel Analytics is not installed.** `@vercel/analytics` is not in
    `package.json`.
  - First-party outbound counter: `JobCard`
    (`components/report/JobCard/JobCard.tsx`) POSTs `{ jobId }` to
    `JOB_CLICK_PATH = '/api/job-clicks'` with `keepalive` on "View original".
    `recordJobClick` (`lib/jobs/record-job-click.ts`) validates against
    `JOB_ID_PATTERN` and increments `jobs.click_count`. The privacy page
    states "The request sends the job id only."
  - SPEC-015 Part 2 "egress" is about **Supabase database egress** (rows
    returned), not outbound click attribution. Its lesson applies here:
    measure before adding writes.
  - **No UTM handling exists anywhere** in the app.
- **i18n / URLs** (SPEC-021): `LOCALES = ['en', 'pt-BR']`
  (`lib/i18n/messages.ts`). English is unprefixed and Portuguese is under
  `/pt-BR`. `localizedPath` (`lib/i18n/localized-path/localized-path.ts`) is
  the only place that knows the scheme. Rewrites and redirects are in
  `lib/i18n/locale-routes/locale-routes.ts`. Any unprefixed page path is
  rewritten to `/en/...`, and the `remote-engineering-radar-locale=pt-BR`
  cookie gets a 307 to `/pt-BR/...`. Localized path segments (`/pt-BR/vagas`)
  were rejected in SPEC-021.
- **SEO**: `app/robots.ts` allows `/` for every agent. `app/sitemap.ts` lists
  `/`, `/jobs`, `/about`, `GUIDE_PATH`, `PRIVACY_PATH`, indexable filter views
  and job pages, with `en`/`pt-BR` alternates.
- **Caching**: `cacheComponents: true` (`next.config.ts`). Report readers use
  `'use cache'` with `REPORT_CACHE_LIFE` (`lib/report/constants.ts`: stale
  300 s, revalidate 3,600 s, expire 86,400 s). GitHub Actions cannot reach
  the runtime to revalidate, so that window bounds staleness.
- **Newsletter**: `newsletter_subscriptions` (focus, country, locale,
  confirmation) and `newsletter_dispatches`. In production the radar's own
  sign-up form is **hidden** (`RESEND_FROM` unset in Vercel, SPEC-040), and
  sign-ups go through the members area (`NEXT_PUBLIC_AREA_URL`, SPEC-031/034),
  which is a separate repository.
- **Alerts**: `scripts/publish-issue-alert.ts`, `scripts/ingest-step-alert.ts`
  and `scripts/ingest-failure-alert.ts` open or comment GitHub issues from
  Actions. That is the existing human-notification channel.
- **Design system**: `@oliveiraswell/ds` (`packages/design-system`,
  `theme.css`). It is monochrome with oklch tokens, `--radius: 0rem` (square
  corners) and Inter (`next/font/google` in `app/[lang]/layout.tsx`). PR #125
  (SPEC-042, open) adds `success`/`warning` status tokens. Color is used only
  for status.
- **Share card**: PR #40 (`feat/social-share-card`, merged) added the static
  `app/opengraph-image.jpg` (1200×630), `app/icon.png` and Open Graph
  metadata in the layout. This spec does not change them. The Instagram cards
  are a separate renderer for a separate format.
- **Footer constants**: `components/site/constants.ts` has `REPOSITORY_URL`,
  `CONTACT_EMAIL` and `PERSONAL_SITE_URL`. Social profile URLs will be added
  there as constants, not env vars, because they never change per
  environment.

---

## 2. Instagram automation

### 2.1 Account setup (manual, done by Wellington, nothing created by this spec)

1. Create an Instagram account, handle to be decided (Open question 1), and
   switch it to a **professional account**. Use **Business**, not Creator.
   Business supports the Facebook Page link and the API publishing path with
   no ambiguity.
2. Create a Facebook Page "Remote Engineering Radar" and link the Instagram
   account to it in Meta Business Suite. The Page is required for the
   **Instagram API with Facebook Login** path.
3. Create a Meta developer app with the **Business** app type and add the
   Instagram use case. Keep it in **development mode** with Wellington's
   accounts as app roles. Meta's App Review page says an app that serves only
   accounts its developer owns or manages needs **Standard Access** and **no
   App Review**. Advanced Access, which needs App Review and Business
   Verification, is only for serving other people's accounts.
4. Record the ids as GitHub Actions **variables** (not secrets):
   `INSTAGRAM_USER_ID` (the IG professional account id) and
   `FACEBOOK_PAGE_ID`.

**Login path decision: Instagram API with Facebook Login.** Reasons: the
brief asks for a Page-linked Business account. It uses the
`instagram_content_publish` permission name, which Meta's docs list for the
Facebook Login path; the Instagram Login path calls it
`instagram_business_content_publish`. It also leaves Page-level insights
available. The Instagram Login path is also documented as supporting
publishing. If Facebook Login setup turns out to be blocked, switch to it.
The code would change only in the token exchange and the permission names.

**Permissions** requested in the token (Standard Access, own account):

| Permission                                 | Why                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `instagram_basic`                          | read the IG user and its media (permalink, reconcile)               |
| `instagram_content_publish`                | create containers, `media_publish`                                  |
| `pages_show_list`, `pages_read_engagement` | resolve the Page → IG account link                                  |
| `instagram_manage_insights`                | Phase 2 insights only                                               |
| `business_management`                      | only if the Page is owned by a Business portfolio (verify at setup) |

### 2.2 Publishing flow (Graph API)

All calls go to `https://graph.facebook.com/{META_GRAPH_API_VERSION}/…`. The
version is a pinned variable, so an upgrade is a reviewed change.

**Single image post**

1. `POST /{INSTAGRAM_USER_ID}/media` with `image_url=<public JPEG URL>` and
   `caption=<text>`. The response is `{ id: <container id> }`. Persist it
   immediately.
2. Poll `GET /{container-id}?fields=status_code,status`:
   - `IN_PROGRESS` → wait and poll again.
   - `FINISHED` → go to step 3.
   - `ERROR` → read `status` for the reason and handle per
     [§2.9](#29-failure-handling).
   - `EXPIRED` → the container was not published within 24 h. Recreate it.
   - `PUBLISHED` → already published. Reconcile (see
     [§2.10](#210-idempotency-and-state-machine)).

   Polling interval: 10 s, up to 5 minutes. Meta's guidance is to poll
   about once a minute for no more than 5 minutes. A JPEG image usually
   finishes in seconds, so 10 s × 30 stays within that window and does not
   leave a run hanging. (Unverified: Meta's container page could not be
   fetched directly. The status values above are as documented in the
   content publishing guide's container section; confirm them against the
   live reference during Phase 1.)

3. `POST /{INSTAGRAM_USER_ID}/media_publish` with
   `creation_id=<container id>`. The response is `{ id: <IG media id> }`.
   Persist it immediately.
4. `GET /{ig-media-id}?fields=permalink,timestamp`. Persist `permalink`.

**Carousel**

1. For each slide (2–10): `POST /{INSTAGRAM_USER_ID}/media` with
   `image_url=<slide URL>&is_carousel_item=true`. Each call returns a child
   container id. Persist each on its `social_post_items` row.
2. Poll each child to `FINISHED`.
3. `POST /{INSTAGRAM_USER_ID}/media` with `media_type=CAROUSEL`,
   `children=<id1,id2,…>` and `caption=<text>`. This returns the parent
   container id.
4. Poll the parent, then `media_publish` with the parent id, as above.

A carousel holds at most **10** items. All slides are cropped to the first
slide's aspect ratio, so every slide uses the same 4:5 size.

**Reels** (Phase 2): `media_type=REELS` with `video_url`, polled the same way.
Producing video needs a renderer the repo does not have (see
[§9](#9-phases-and-milestones)).

### 2.3 Image hosting requirements and decision

Meta fetches the image from a **public URL** at container creation. Its
documented constraints for feed images:

- **JPEG only.** PNG is not accepted for feed images.
- Up to **8 MB**.
- Aspect ratio between **4:5 and 1.91:1**. 3:4 is allowed in the app since
  2025, but not documented for the API. Do not use it.
- Width 320–1440 px. Larger images are scaled down (third-party summaries;
  treat as unverified).

**Decision: render on demand from a route on the site, from a frozen
snapshot, as JPEG.** No object storage, no new vendor.

- Route handler: `app/api/social/cards/[postId]/[slide]/route.tsx`.
  `/api/*` is already excluded from the locale rewrites (`UNPREFIXED_PAGE`
  in `locale-routes.ts`) and from `proxy.ts`'s matcher.
- It reads `social_posts` and `social_post_items.snapshot` (the job fields
  frozen when the post was planned, see
  [§2.10](#210-idempotency-and-state-machine)). It never reads the live job,
  so the image Meta fetches is the image that was reviewed.
- It renders with `ImageResponse` from `next/og` (Satori + resvg, documented
  in `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/image-response.md`).
  `ImageResponse` **outputs PNG**, so the handler converts the PNG buffer to
  JPEG (quality 90, 4:4:4 chroma for sharp text) with `sharp`. `sharp` is
  already in `pnpm-lock.yaml` as Next's transitive dependency, pinned by the
  `sharp@<0.35.4` override. The Phase 0 PR, which adds the card route,
  adds it as a direct, exactly pinned dependency in its own commit. That PR states why: the API rejects PNG.
- Response headers: `Content-Type: image/jpeg`,
  `Cache-Control: public, max-age=31536000, immutable`, and
  `X-Robots-Tag: noindex`.
- It serves a post created in the last 30 days in any status except
  `failed`, so dry-run summaries and approval issues can show their cards.
  After 30 days only `published` posts are served. Anything else gets 404.
  The post id is a random UUID and is not listed anywhere public.
- Size budget: `ImageResponse` has a **500 KB bundle limit**, which counts
  fonts. Inter Regular 400 and SemiBold 600 as **latin-subset TTF** fit.
  `woff2` is not supported (only `ttf`, `otf`, `woff`). The fonts live in
  `lib/social/cards/fonts/`, and the license file is committed with them.
- Before creating a container, the publisher fetches each card URL from
  GitHub Actions and checks: `200`, `image/jpeg`, JPEG magic bytes,
  dimensions equal to the template's, and size < 8 MB. A failed check marks
  the post `failed` without calling Meta.

Alternatives not adopted:

- Supabase Storage public bucket: an already-used vendor, but a second write
  path with its own retention, and free-tier limits apply.
- Vercel Blob: usage-billed beyond the Hobby allowance. **Paid risk; not
  adopted.**
- Commit images to the repo: pollutes history.

### 2.4 Job selection rules

Selection is a pure function, `selectSocialJobs`, in
`lib/social/selection/select-social-jobs.ts`. It takes the candidates, the
channel's post history, the current time and the slot options. It is tested in
isolation (see [§10](#10-testing-and-eval-plan)). The repository query
supplies the candidates. The function applies the rules in this order.

**Candidate query** (`createSocialRepository(db).listCandidates`, new):

```text
jobs.is_active = true
AND jobs.remote_policy = 'remote'                 -- REMOTE_POLICY_REMOTE
AND jobs.first_seen_at > :since                   -- only new since last plan
AND (jobs.posted_at IS NULL OR jobs.posted_at > now() - SOCIAL_MAX_JOB_AGE_MS)
AND jobs.score >= SOCIAL_MIN_SCORE
AND jobs.source IN SOCIAL_SOURCE_ALLOWLIST
AND companies.kind <> 'staffing'
AND jobs.role_focus ?| SOCIAL_LANES               -- lane allowlist
AND companies.slug NOT IN SOCIAL_COMPANY_BLOCKLIST
```

`:since` is the `planned_for` of the channel's last post with status
`published` or `awaiting_approval`. With no previous post it is
`now() - 72h`.

**Rules and constants** (`lib/social/constants.ts`, code-reviewed, no env):

| Rule                       | Value                                      | Why                                                                                                                                                              |
| -------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SOCIAL_MIN_SCORE`         | 60 (start)                                 | Score is 0–100. Senior + React + TS + Remote is already 70, so 60 keeps on-topic roles and drops borderline ones. Tune from the dry-run distribution in Phase 1. |
| `SOCIAL_MAX_JOB_AGE_MS`    | 7 days                                     | The radar keeps jobs for 30 days (`JOB_MAX_AGE_MS`). A social audience expects fresh roles.                                                                      |
| `SOCIAL_LANES`             | `react`, `platform`, `mobile`, `product`   | Excluded: `recruiting` (per brief), `annotation` (gig work, a weak brand fit), and jobs with no lane.                                                            |
| `SOCIAL_SOURCE_ALLOWLIST`  | `greenhouse`, `ashby`, `lever`             | Redistribution terms, see [§11](#11-risks-and-mitigations). Other sources join only after their terms are checked (Open question 6).                             |
| `SOCIAL_COMPANY_BLOCKLIST` | `[]` (slugs)                               | Companies that asked not to be promoted, or that misrepresent remote work. A PR changes it.                                                                      |
| Seniority                  | exclude `junior`                           | `junior` scores −100 already. This makes the exclusion explicit.                                                                                                 |
| Staffing firms             | excluded via `companies.kind = 'staffing'` | Intermediary listings (Andela, Turing, Toptal) are not the employer. Consultancies stay: they are the employer.                                                  |

**Hard dedupe: never post the same job twice on a channel**

- By id: unique index on `social_post_items (channel, job_id)`.
- Across sources and runs: unique index on
  `social_post_items (channel, dedupe_key)`, where
  `dedupe_key = normalizeCompanyName(company.name) + '|' + normalizeJobTitle(job.title)`.
  This reuses SPEC-008's normalizers, the same key family that SPEC-036's
  twin retirement uses. A role reposted by a second source on another day
  has a new `job_id` but the same `dedupe_key`, so the insert fails and the
  job is skipped.
- A company that lists the same title twice (two openings) is posted once.
  That is accepted: the card links to the radar, which lists both.
- Rows of a post that ends `failed` or `skipped` are **deleted** in the same
  transaction that sets the terminal status. Their jobs then become eligible
  again. Rows of `published` posts are never deleted.

**Diversity** (greedy, after sorting by `score desc, first_seen_at desc`):

| Constraint (per post)                           | Digest carousel (N=5)                                                                                                       | Single-job card                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Max jobs per company                            | 1                                                                                                                           | n/a                                                         |
| Max jobs per lane                               | 3                                                                                                                           | rotate: not the same lane as the previous single post       |
| Max jobs sharing `technologies[0]` (main stack) | 2                                                                                                                           | rotate: not the same main stack as the previous single post |
| Geography                                       | at least 1 job open to Brazil/LATAM when one exists (`countries`/`geographies` contain `brazil` or `latam`, or `worldwide`) | none                                                        |
| Salary presence                                 | **not applicable**: no salary field exists                                                                                  | n/a                                                         |

If fewer than `SOCIAL_DIGEST_MIN_ITEMS = 3` jobs pass, the digest slot is
`skipped` with reason `not_enough_jobs`. The account never posts a
half-empty carousel.

**Re-check just before publishing** (in the publish step, not the planner):

- Reload each item's job: still `is_active`, still `remote_policy='remote'`,
  and `last_seen_at > now() - 36h` (the last daily ingest saw it).
- Single post: if the job fails the check, the post is `skipped`
  (`job_expired`).
- Carousel: drop the failed slides. If ≥ 3 remain, re-snapshot the order,
  re-render and continue. Otherwise the post is `skipped`.
- In approval mode, dropping slides after approval sends the post back to
  `awaiting_approval` instead of publishing a changed post.

### 2.5 Language decision

**Instagram: one account, Portuguese (pt-BR) captions and card labels. Job
titles stay as posted (usually English).**

Reasons: the README states the radar is focused on Brazil, LATAM and the
Americas. The pt-BR lane digest and the `/pt-BR` URLs already exist.
Brazilian developers are a large Instagram audience. One account in one
language beats two half-fed accounts, and bilingual captions double the
length of a format that is read in two seconds. Job titles are never
translated, the same rule as SPEC-021.

- Card labels come from a new `social` section in the existing catalogs
  (`lib/i18n/messages.ts`, `en` and `pt-BR`). Both locales are filled, so the
  LinkedIn generator and a later English account can reuse them.
- Captions are template functions per locale in
  `lib/social/captions/captions.ts`.
- **LinkedIn: English** for the company page (international remote audience
  and recruiters). The Phase 0 kit also produces a pt-BR variant for
  Wellington's personal reshare.

### 2.6 Post templates

All cards are rendered by `lib/social/cards/` components (JSX for Satori,
flexbox only, no `grid`), with tokens converted from
`packages/design-system/theme.css`. Satori cannot read CSS variables or
oklch, so `lib/social/cards/constants.ts` holds hex values computed from the
oklch tokens:

| Token                      | oklch (theme.css)  | Card hex (approx.) |
| -------------------------- | ------------------ | ------------------ |
| `background` (light)       | `oklch(0.98 0 0)`  | `#f9f9f9`          |
| `foreground` (light)       | `oklch(0.23 0 0)`  | `#1d1d1d`          |
| `muted-foreground` (light) | `oklch(0.535 0 0)` | `#6d6d6d`          |
| `border` (light)           | `oklch(0.91 0 0)`  | `#e1e1e1`          |
| `background` (dark)        | `oklch(0.165 0 0)` | `#0e0e0e`          |
| `foreground` (dark)        | `oklch(0.91 0 0)`  | `#e1e1e1`          |

Style rules: monochrome, square corners (`--radius: 0`), Inter 400/600, no
company logos (trademarks, see [§11](#11-risks-and-mitigations)), no emoji in
the image. The dark variant is the default on Instagram because it stands
out in the feed. Light is used for stats cards.

**Sizes**

| Template                 | Size           | Ratio | Where                                                  |
| ------------------------ | -------------- | ----- | ------------------------------------------------------ |
| `job` single card        | 1080×1350      | 4:5   | IG feed, LinkedIn image post                           |
| `digest` carousel slides | 1080×1350 each | 4:5   | IG carousel (all slides must share the ratio)          |
| `stats` insight card     | 1080×1350      | 4:5   | IG feed, LinkedIn                                      |
| `story` (Phase 2)        | 1080×1920      | 9:16  | IG Stories (API supports `media_type=STORIES`, verify) |

1080×1080 is not used: 4:5 takes more feed height, and mixing ratios inside a
carousel crops slides.

**Single-job card (`job`)**

```text
┌──────────────────────────────────────────┐ 1080
│ REMOTE ENGINEERING RADAR        15 dez   │  ← wordmark, date (pt-BR)
│──────────────────────────────────────────│
│                                          │
│ Senior Frontend Engineer                 │  ← title, 600, up to 3 lines,
│ (React)                                  │    ellipsis after
│                                          │
│ Acme Corp                                │  ← company, 400, muted
│                                          │
│ ┌───────┐ ┌────────────┐ ┌─────────┐     │  ← technologies[0..2]
│ │ React │ │ TypeScript │ │ Node.js │     │    square chips, border only
│ └───────┘ └────────────┘ └─────────┘     │
│                                          │
│ Remoto · Brasil, LATAM                   │  ← work model + geographies
│ Sênior · score 82                        │  ← seniority label, score
│                                          │
│──────────────────────────────────────────│
│ Vaga completa: link na bio               │  ← CTA (catalog)
│ remote-engineering-radar.vercel.app      │
└──────────────────────────────────────────┘ 1350
```

**Digest carousel (`digest`): "Top 5 vagas remotas do dia"**

```text
Slide 1 (cover)                    Slides 2..N+1 (one job each)
┌──────────────────────────┐       ┌──────────────────────────┐
│ REMOTE ENGINEERING RADAR │       │ 1/5            15 dez    │
│                          │       │ Staff Platform Engineer  │
│ Top 5 vagas remotas      │       │ Globex                   │
│ de hoje                  │       │ [AWS] [Kubernetes]       │
│                          │       │ Remoto · Worldwide       │
│ 15 dez 2026              │       │ Staff · score 88         │
│ React · Cloud · Mobile   │       │                          │
│                          │       │                          │
│ Arraste →                │       │ Link na bio              │
└──────────────────────────┘       └──────────────────────────┘
Last slide (CTA)
┌──────────────────────────┐
│ Mais N vagas novas hoje  │  ← count from readLatestIngestNewJobs
│ no radar.                │
│ Receba por e-mail:       │
│ link na bio              │
│ @handle                  │
└──────────────────────────┘
```

At most 1 cover, 5 jobs and 1 CTA, so 7 slides, under the 10-slide limit.

**Stats / insight card (`stats`, weekly, Phase 2)**

The data comes from existing columns only:

- New remote jobs this week, by lane (`role_focus`, `first_seen_at`).
- Top 5 technologies by job count (`technologies`).
- Share of jobs open to Brazil/LATAM (`countries`, `geographies`).
- Most active hiring companies (`hiring_score`, `hiring_signals`).

**Salary trends are excluded** until a separate spec adds a normalized salary
field with currency and period. Inferring salary from description text in a
public post is a correctness and legal risk.

```text
┌──────────────────────────────────────────┐
│ RADAR DA SEMANA            8–14 dez      │
│                                          │
│ 412 vagas remotas novas                  │
│                                          │
│ React      ████████████████  180         │  ← flex bars, no charts lib
│ Cloud/Ops  ████████          95          │
│ Mobile     ████              48          │
│ Product    ███               39          │
│                                          │
│ Stacks: TypeScript · React · AWS · Node  │
│ 31% abertas ao Brasil/LATAM              │
└──────────────────────────────────────────┘
```

**Caption templates** (template functions, no LLM; ≤ 1,000 characters;
Instagram's cap is 2,200, an unverified third-party figure):

`job`, pt-BR:

```text
Vaga remota: Senior Frontend Engineer (React) na Acme Corp.

Stack: React, TypeScript, Node.js
Aberta a: Brasil, LATAM
Publicada há 1 dia na fonte original (Greenhouse).

A vaga completa e o link para se candidatar estão no link da bio → "Vagas de hoje".

O Remote Engineering Radar lista vagas públicas de empresas; não recrutamos nem intermediamos.

#vagasremotas #react #frontend #trabalhoremoto #devbrasil
```

`job`, en (LinkedIn page):

```text
Remote role: Senior Frontend Engineer (React) at Acme Corp.

Stack: React, TypeScript, Node.js
Open to: Brazil, LATAM
Posted 1 day ago at the original source (Greenhouse).

Full listing and apply link: https://remote-engineering-radar.vercel.app/jobs/<id>?utm_source=linkedin&utm_medium=post&utm_campaign=job-<id8>&utm_content=<post-id8>

Remote Engineering Radar lists public job posts from companies. We do not recruit or broker.

#remotejobs #react #frontend #hiring
```

`digest`, pt-BR:

```text
Top 5 vagas remotas de hoje (15/12) 👇

1. Staff Platform Engineer, Globex (AWS, Kubernetes)
2. Senior Frontend Engineer, Acme (React, TypeScript)
3. Senior Mobile Engineer, Initech (React Native)
4. Senior Fullstack Engineer, Umbrella (Node.js, React)
5. Product Manager, Hooli

Todas com link para a vaga original: link na bio → "Top 5 de 15/12".
Mais 37 vagas novas hoje no radar.

#vagasremotas #trabalhoremoto #devbrasil #react #cloud
```

Caption rules:

- Company names and titles are inserted verbatim and escaped. Text is
  truncated at word boundaries with `…`, never mid-word.
- The source is always named ("na fonte original (Greenhouse)"), using the
  labels in `lib/jobs/source-labels/source-labels.ts`.
- Emoji: at most 1, only in `digest` captions.
- The disclaimer line ("não recrutamos…") is always present.
- Instagram captions carry no URL: links are not clickable there.

**Hashtags**

- **Max 5 per post.** Instagram capped hashtags at five per post and Reel
  (announced by Adam Mosseri, December 2025). It also said hashtags help
  search, not reach.
- Sets live in `lib/social/hashtags/constants.ts`:
  - base (always 2): `#vagasremotas`, `#trabalhoremoto` (pt-BR);
    `#remotejobs`, `#hiring` (en)
  - by lane: react `#react #frontend`; platform `#devops #cloud`; mobile
    `#reactnative #mobile`; product `#produto` / `#productmanagement`
  - by main technology (1 tag): `#typescript`, `#nodejs`, `#aws`,
    `#kubernetes`, …
  - community (rotating, 1 tag): `#devbrasil`, `#programacao`,
    `#desenvolvimento`
- Choice is deterministic: 2 base tags, then lane, then technology, then the
  community tag picked by `postIndex % set.length`. The same input gives the
  same caption, which keeps snapshot tests stable.

**CTA**: every Instagram post says "link na bio". The bio link opens
`/pt-BR/links` ([§5](#5-own-link-in-bio-page)), whose top block is the
latest post. The digest caption names the block ("Top 5 de 15/12") so the
reader can find it.

### 2.7 Schedule and cadence

Times are **hypotheses** to test with Insights in Phase 2. They are not
facts about the audience.

| Slot     | When (UTC / São Paulo)    | Content                                                           | Phase |
| -------- | ------------------------- | ----------------------------------------------------------------- | ----- |
| `am`     | Mon–Fri 12:30 / 09:30     | `digest` carousel (Top 5 of the day)                              | 1     |
| `pm`     | Tue and Thu 21:30 / 18:30 | `job` single card (highest-scoring job not in the morning digest) | 1     |
| `weekly` | Sat 13:00 / 10:00         | `stats` card                                                      | 2     |

That is 7 posts a week. Hard cap: `SOCIAL_MAX_POSTS_PER_DAY = 2` per channel
(constant). Meta's own publishing limit is far higher; see below.

Ingest runs at 11:00 UTC. The `am` planner requires the latest
`ingestion_runs.completed_at` to be from today (UTC) and later than 10:30
UTC. Otherwise it waits (exits successfully) and the next scheduled run
retries the slot. A slot is abandoned (`skipped`, `stale_ingest`) after
16:00 UTC.

**Publishing rate limit.** Meta's documentation is inconsistent. The content
publishing guide's overview says **100** API-published posts per rolling
24 h, while the same guide's limits section, the `media_publish` reference
and the `content_publishing_limit` reference say **50**. A carousel counts
as one post. Container creation is limited to 400 per rolling 24 h. The
publisher does not hardcode either number. Before each publish it calls
`GET /{INSTAGRAM_USER_ID}/content_publishing_limit?fields=config,quota_usage`
and skips publishing when `quota_usage >= config.quota_total`. The cadence
above (≤ 2 per day) is 4 % of the lower figure.

### 2.8 Where it runs

| Option                                              | Fit                                                                                                                                                                                           | Verdict                                             |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **GitHub Actions cron** (new workflow `social.yml`) | Same place as ingest, digest and alerts. Secrets in the `production-ingestion` environment. No function duration limit (container polling can take minutes). Free for a public repo.          | **Chosen**                                          |
| Vercel cron                                         | No `vercel.json` today. Hobby crons have limited frequency (unverified for the current plan). Function duration limits clash with 5-minute polling. Secrets would have to live in Vercel too. | Not chosen                                          |
| After-ingest step in `ingest.yml`                   | Couples a social failure to the catalog run, which already has three conditional steps. Slots (09:30, 18:30) don't match ingest time.                                                         | Not chosen. The planner reads ingest state instead. |

`.github/workflows/social.yml` (sketch):

```yaml
name: Social
on:
  schedule:
    - cron: '30 12 * * 1-5' # am digest
    - cron: '30 21 * * 2,4' # pm single
    - cron: '0 13 * * 6' # weekly stats (Phase 2)
    - cron: '0 14 * * *' # token expiry check, retention; insights (Phase 2)
    - cron: '0 12 * * 1' # weekly LinkedIn kit + report
  workflow_dispatch:
    inputs:
      operation:
        type: choice
        options:
          - plan
          - publish
          - approve
          - reject
          - retry
          - pause
          - resume
          - kit
          - report
          - check-token
      post_id: { type: string, default: '' }
      channel:
        type: choice
        default: instagram
        options:
          - instagram
          - linkedin
jobs:
  social:
    runs-on: ubuntu-latest
    environment: production-ingestion
    timeout-minutes: 15
    concurrency: { group: social-publish, cancel-in-progress: false }
    permissions: { contents: read, issues: write }
    # steps: checkout, pnpm, `pnpm social:run` with operation from schedule/dispatch
```

- Scripts follow the repo's `tsx --conditions=react-server` pattern in
  `package.json`: `pnpm social:run` (plan and publish for the current slot),
  `pnpm social:kit`, `pnpm social:report` and `pnpm social:check-token`.
- The site (Vercel) only serves `/api/social/cards/...` and `/links`. It
  holds **no Meta or LinkedIn secret**.
- `cancel-in-progress: false` plus the `social-publish` concurrency group
  means two runs never publish at once. Combined with the DB state machine,
  a slot cannot double-publish.
- Production migrations stay Wellington's call. The existing
  `pnpm db:deploy` step in `ingest.yml` applies pending migrations on the
  push to `main` that merges a PR, so **merging the Phase 0/1 PR is the
  manual act that creates the tables**. `social.yml` never runs migrations.

### 2.9 Failure handling

| Failure                                                                                                       | Detection            | Action                                                                                                                    | Status                                                   |
| ------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Card route not 200 / not JPEG / wrong size                                                                    | pre-flight fetch     | no Meta call; Sentry + issue                                                                                              | `failed` (`card_invalid`)                                |
| HTTP 5xx, network error, Graph `code` 1, 2                                                                    | response             | retry in-run: 3 attempts, backoff 2 s, 8 s, 30 s (jittered); then leave for next run                                      | unchanged; `attempts += 1`, `next_attempt_at = now + 1h` |
| Rate limit: Graph `code` 4, 17, 32, 613, or HTTP 429                                                          | response             | stop the run; no further calls                                                                                            | unchanged; `next_attempt_at = now + 1h`                  |
| Publish quota reached (`content_publishing_limit`, or error code 9 / subcode 2207042, third-party documented) | pre-check / response | stop; Sentry warning                                                                                                      | unchanged; next slot                                     |
| Token invalid or expired (Graph `code` 190)                                                                   | response             | **auto-pause channel** (`social_channel_settings.paused = true`, `paused_reason='token'`); severe issue                   | unchanged                                                |
| Permission or policy error (`code` 10, 200–299)                                                               | response             | auto-pause; severe issue                                                                                                  | `failed`                                                 |
| Container `ERROR`                                                                                             | poll                 | log `status` text; if image-related (e.g. aspect error 36003) → `failed`, no retry; otherwise recreate the container once | `failed` or retry                                        |
| Container `EXPIRED`                                                                                           | poll                 | recreate the container once (containers live 24 h)                                                                        | retry                                                    |
| Poll timeout (5 min, still `IN_PROGRESS`)                                                                     | poll                 | keep the container id; next run resumes polling, no new container                                                         | `container_created`                                      |
| Carousel child failed                                                                                         | child poll           | drop that slide; ≥ 3 remain → rebuild parent; else fail                                                                   | per §2.4                                                 |
| Job expired at re-check                                                                                       | §2.4                 | skip / drop slide                                                                                                         | `skipped` (`job_expired`)                                |
| `attempts >= 5`                                                                                               | any                  | dead letter: stop retrying; issue `[warning] Social post failed` with the post id and last error                          | `failed`                                                 |

Alerts reuse what exists:

- **Sentry**: `captureException` with tags `channel`, `post_id`, `status`
  and `graph_code`. The ingest CLI already initializes Sentry from
  `SENTRY_DSN`.
- **GitHub issues**: open or comment `[warning] Social post failed` and
  `[severe] Social channel paused`, with the same open-or-comment behavior as
  `scripts/publish-issue-alert.ts`.

Logs never print the token. Request URLs are logged without the
`access_token` query parameter, the same pattern as Jooble's key stripping in
SPEC-041. Errors are rethrown with fixed messages when a URL might carry the
token.

### 2.10 Idempotency and state machine

```text
                    ┌──────────── reject ─────────────┐
                    │                                 ▼
planned ──(approval mode)──► awaiting_approval ──► skipped
   │                              │ approve
   │◄─────────────────────────────┘
   ▼
rendering ──(pre-flight ok)──► container_created ──► published
   │                              │    ▲ resume polling
   │ card invalid                 │────┘
   ▼                              ▼
 failed ◄───────── permanent error / attempts >= 5
```

- `planned`: items chosen, snapshots frozen, caption rendered and stored.
  In `auto` mode the post goes straight on. In `approval` mode it moves to
  `awaiting_approval`.
- `rendering`: card URLs pre-flighted.
- `container_created`: all container ids persisted (children and parent).
- `published`: `external_media_id`, `permalink` and `published_at` set.
- `failed` / `skipped`: terminal; `social_post_items` rows deleted (jobs
  released).

Idempotency rules:

1. **One post per channel per slot**: `slot_key` is unique, for example
   `instagram:2026-12-15:am`. The planner inserts with
   `ON CONFLICT DO NOTHING`, so a rerun of the same cron does not plan twice.
2. **Persist before the next call**: each Graph response id is written
   before the next request. A crash resumes from the stored state.
3. **No blind re-publish**: if a run finds a post in `container_created` and
   the parent container's `status_code` is `PUBLISHED`, or the run cannot
   tell whether `media_publish` succeeded (timeout), it reconciles first. It
   calls `GET /{INSTAGRAM_USER_ID}/media?fields=id,caption,timestamp,permalink&limit=10`
   and looks for a media item whose caption contains the post's
   `caption_fingerprint` (the last line of every caption is the date and
   short post id, for example `· 15/12 · a1b2c3`). A match is adopted as the
   published media.
4. **Transitions are conditional updates**:
   `UPDATE social_posts SET status = :next WHERE id = :id AND status = :expected`.
   Zero rows updated means another run moved it, so stop.

**Prisma models (sketch only: no migration is created by this spec)**

```prisma
/// One planned or published social post. `slotKey` makes a cron rerun idempotent.
model SocialPost {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  channel            String    @db.Text            // 'instagram' | 'linkedin'
  kind               String    @db.Text            // 'job' | 'digest' | 'stats'
  slotKey            String    @unique(map: "social_posts_slot_key_unique") @map("slot_key") @db.Text
  mode               String    @db.Text            // 'dry-run' | 'approval' | 'auto' | 'manual'
  status             String    @db.Text            // see state machine
  locale             String    @db.Text            // 'pt-BR' | 'en'
  caption            String    @db.Text
  captionFingerprint String    @map("caption_fingerprint") @db.Text
  campaign           String    @db.Text            // utm_campaign, e.g. 'daily-top-5-2026-12-15'
  plannedFor         DateTime  @map("planned_for") @db.Timestamptz(6)
  approvedAt         DateTime? @map("approved_at") @db.Timestamptz(6)
  containerId        String?   @map("container_id") @db.Text
  externalMediaId    String?   @map("external_media_id") @db.Text   // IG media id or LinkedIn post URN
  permalink          String?   @db.Text
  publishedAt        DateTime? @map("published_at") @db.Timestamptz(6)
  attempts           Int       @default(0)
  nextAttemptAt      DateTime? @map("next_attempt_at") @db.Timestamptz(6)
  statusReason       String?   @map("status_reason") @db.Text      // 'not_enough_jobs', 'job_expired', …
  lastError          String?   @map("last_error") @db.Text         // never contains a token
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt          DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(6)
  items              SocialPostItem[]
  insights           SocialPostInsight[]

  @@index([channel, status, plannedFor], map: "social_posts_channel_status_planned_for_idx")
  @@map("social_posts")
}

/// One job inside a post. The unique indexes are the hard dedupe.
model SocialPostItem {
  id          String     @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  postId      String     @map("post_id") @db.Uuid
  channel     String     @db.Text            // denormalized so the unique indexes can use it
  jobId       String     @map("job_id") @db.Uuid
  dedupeKey   String     @map("dedupe_key") @db.Text
  position    Int
  snapshot    Json       @db.JsonB           // title, company, technologies[0..2], seniority, score, geographies, source, postedAt
  containerId String?    @map("container_id") @db.Text   // carousel child container
  post        SocialPost @relation(fields: [postId], references: [id], onDelete: Cascade, map: "social_post_items_post_id_fk")

  @@unique([channel, jobId], map: "social_post_items_channel_job_id_unique")
  @@unique([channel, dedupeKey], map: "social_post_items_channel_dedupe_key_unique")
  @@unique([postId, position], map: "social_post_items_post_id_position_unique")
  @@map("social_post_items")
}
```

`job_id` has **no foreign key** to `jobs`, like `ingestion_source_runs.run_id`
and `ingest_raw_pages.run_id`. Jobs are deleted after `JOB_RETENTION_MS`
(60 days), and the dedupe history must outlive them.

```prisma
/// DB half of the kill switch, and the place auto-pause writes to.
model SocialChannelSetting {
  channel        String    @id @db.Text
  paused         Boolean   @default(true)
  pausedReason   String?   @map("paused_reason") @db.Text
  tokenExpiresAt DateTime? @map("token_expires_at") @db.Timestamptz(6)  // metadata only, never the token
  updatedAt      DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(6)

  @@map("social_channel_settings")
}

/// Phase 2. One row per post, metric and fetch day.
model SocialPostInsight {
  postId    String     @map("post_id") @db.Uuid
  metric    String     @db.Text
  day       DateTime   @db.Date
  value     Int
  fetchedAt DateTime   @default(now()) @map("fetched_at") @db.Timestamptz(6)
  post      SocialPost @relation(fields: [postId], references: [id], onDelete: Cascade, map: "social_post_insights_post_id_fk")

  @@id([postId, metric, day])
  @@map("social_post_insights")
}

/// Aggregated, anonymous attribution counters (§6). No visitor id, IP, or user agent.
model AttributionDailyCount {
  day      DateTime @db.Date
  event    String   @db.Text
  source   String   @db.Text      // '' when absent
  medium   String   @db.Text
  campaign String   @db.Text
  content  String   @db.Text
  target   String   @default("") @db.Text      // link_in_bio_click only
  postId   String   @default("") @map("post_id") @db.Text
  jobId    String   @default("") @map("job_id") @db.Text
  locale   String   @db.Text
  count    Int      @default(0)

  @@id([day, event, source, medium, campaign, content, target, postId, jobId, locale])
  @@index([campaign, day], map: "attribution_daily_counts_campaign_day_idx")
  @@map("attribution_daily_counts")
}
```

The migration seeds `social_channel_settings` with one paused row per
channel (`instagram` and `linkedin`). A fresh deploy is therefore
**paused by default**.

Row level security follows the existing pattern: every new table gets
`ENABLE ROW LEVEL SECURITY`, as in
`prisma/migrations/20261207042947_ingest_raw_pages/migration.sql`.

### 2.11 Kill switch, modes, dry run, approval

**Kill switch: both halves must allow posting.**

- Env half: `SOCIAL_ENABLED` (GitHub Actions variable). Anything other than
  `true` means the run only logs "social disabled" and exits 0.
- DB half: `social_channel_settings.paused`. Set by
  `workflow_dispatch operation=pause|resume`, by SQL, or automatically on
  token or policy errors. It starts `true`.

**Mode**: `SOCIAL_MODE` (GitHub Actions variable) is one of `dry-run`
(default when unset), `approval` or `auto`.

- **dry-run**: plan, freeze snapshots, render captions, pre-flight every card
  URL, and write rows with `mode='dry-run'` and status `skipped` (reason
  `dry_run`). The dedupe rows are therefore released. It calls no Meta
  write endpoint. The read-only `content_publishing_limit` call is allowed.
  The run writes a step summary with captions and card links. Locally,
  `pnpm social:run --dry-run` prints the same against the dev DB and
  `http://localhost:3000` cards.
- **approval** (the MVP default once Phase 1 ships):
  1. The planner moves the post to `awaiting_approval` and opens a GitHub
     issue, `[social] Draft instagram 2026-12-15 am`, with the card URLs (the
     issue renders them as images), the full caption, each job's radar link,
     and the exact dispatch command to approve or reject.
  2. Wellington approves by dispatching `social.yml` with
     `operation=approve` and the `post_id` (or `operation=reject`). The run
     closes the issue with a comment.
  3. An approved post publishes at the next run of its slot (or immediately
     when `approve` is dispatched within the slot window). A draft not
     approved by the slot's cutoff (16:00 UTC for `am`, 23:59 UTC for `pm`)
     becomes `skipped` (`not_approved`).

  GitHub is the review queue because it already notifies Wellington. A
  Telegram/Slack bot, an email, or a review page would be a new channel or
  need auth that the radar does not have.

- **auto**: as approval, without the gate. Allowed only after the exit
  criteria in [§9](#9-phases-and-milestones).

### 2.12 Token lifecycle

- Short-lived user token (about 1 h) from the Graph API Explorer or the
  Facebook Login flow → exchanged for a **long-lived token (60 days)** with
  `GET /oauth/access_token?grant_type=fb_exchange_token&client_id=…&client_secret=…&fb_exchange_token=…`.
  Wellington does this by hand on a workstation, per a runbook in the Phase 1
  PR's README section.
- Stored only as the GitHub Actions **secret** `INSTAGRAM_ACCESS_TOKEN` in
  `production-ingestion`. It is not stored in Vercel or the DB. The DB keeps
  only `token_expires_at`.
- `pnpm social:check-token` (daily cron) calls `GET /debug_token` with an app
  token (`META_APP_ID` + `META_APP_SECRET`) and writes `expires_at` to
  `social_channel_settings.token_expires_at`. It opens
  `[warning] Instagram token expires in N days` at **14 days** and comments
  again at **7** and **3 days**.
- **Refresh is manual in MVP.** A workflow cannot update its own environment
  secrets without a PAT with admin rights, and adding that is a worse
  security trade than a reminder every ~50 days. On expiry, Graph returns
  code 190 → auto-pause → severe issue → Wellington mints a new token,
  updates the secret, and dispatches `resume`. Nothing is lost: planned
  posts wait or skip their slot.
- Preferred if available at setup (Open question 3): a **system user** token
  from Meta Business Suite. Meta's docs describe business-integration system
  user tokens for the Instagram API with unified login. Their lifetime was
  not verified for this spec. If it does not expire, the reminder logic stays
  as a safety net.
- Page access tokens derived from a long-lived user token are commonly
  reported not to expire. That is unverified here and not relied on.

---

## 3. LinkedIn

### 3.1 Company page

Wellington creates the page **"Remote Engineering Radar"**. Logo is
`app/icon.png`, cover art is from `app/opengraph-image.jpg`, and the website
is `/links?utm_source=linkedin&utm_medium=bio&utm_campaign=profile` (see
[§5](#5-own-link-in-bio-page)). Language: English.

### 3.2 API access path (Phase 3, conditional)

Posting as an organization needs the **Community Management API** with the
`w_organization_social` permission (post, comment and like on behalf of an
organization). It is restricted to members with the page role ADMINISTRATOR,
CONTENT_ADMIN or DIRECT_SPONSORED_CONTENT_POSTER. Posts go through the
**Posts API** (`POST /rest/posts`, `author: urn:li:organization:<id>`, image
via the Images API upload).

Application path, per LinkedIn's docs:

1. Create a developer app on a **new app with no other API products**. Only
   such an app can request Community Management **Development tier**. A
   rejected app cannot re-apply; a new app is needed.
2. A super admin of the LinkedIn Page verifies the app.
3. Submit the access form: **business email address (verified; personal
   email addresses do not pass vetting)**, the organization's legal name,
   registered address, website and privacy policy.
4. **Development tier**: 500 calls per app per 24 h, 100 per member per 24 h,
   no BATCH_GET, no social-action webhooks. The integration must be built
   within 12 months.
5. **Standard tier**: a separate request with a company and product
   overview, test credentials, and a **screen recording** of every use case
   in the form.
6. Timelines are not published. Treat them as weeks to months, and possibly a
   rejection.

**Blocking condition:** LinkedIn states the Community Management APIs are
"only available to **registered legal organizations** for commercial use
cases only". The radar is a personal project (`app/[lang]/privacy` says "a
personal public site"). Unless Wellington applies as a registered legal
entity with a business email domain, the application is expected to be
rejected (Open question 8). **Phase 3 therefore does not start until that is
answered.** The Phase 0 manual kit is the LinkedIn plan of record.

**Tokens** (if approved): access tokens last **60 days**. **Programmatic
refresh tokens (365 days, TTL not reset on refresh) are offered to approved
Marketing Developer Platform partners**. Without them, Wellington
re-authorizes every 60 days, using the same reminder pattern as
§2.12 (the expiry is stored in `social_channel_settings.token_expires_at` for
the `linkedin` row). Rate limits reset at **midnight
UTC**, and a breach returns 429. API versions are monthly (the
`LinkedIn-Version` header, `YYYYMM`). The `202601` version sunsets on 2027-01-15, so pin a current
version and track sunsets.

### 3.3 Phase 0 fallback: manual kit (plan of record)

`pnpm social:kit` (weekly cron, Mondays 12:00 UTC, plus `workflow_dispatch`)
plans **3 LinkedIn posts for the week** (Mon/Wed/Fri) with the same selection
rules (§2.4, `channel='linkedin'`) and writes them as `social_posts` with
`mode='manual'` and status `awaiting_approval`. It opens one GitHub issue,
`[social] LinkedIn kit week 2026-W51`, with, per post:

- the card image URL (1080×1350 JPEG from the same route);
- the English caption, ready to paste, with the **UTM link already in it**
  (LinkedIn captions are clickable);
- 3–5 suggested hashtags;
- a pt-BR variant for Wellington's **personal** profile reshare, with
  `utm_medium=manual`;
- the dispatch command to mark it published:
  `operation=approve post_id=<uuid>` with the optional permalink pasted into
  the issue. In `manual` mode, approve means "posted by hand" and sets
  `published`.

Why also share from the personal profile: LinkedIn distributes posts from
members through their network, and a member's posts usually reach far more
people than a new company page with few followers. That is widely reported
by practitioners, not an official LinkedIn statement. Mark it as a
hypothesis to measure: compare `utm_source=linkedin&utm_medium=manual` with
`utm_medium=post` in §6.

**Automated posting to personal profiles is out of scope.** The self-serve
"Share on LinkedIn" product (`w_member_social`) would technically allow it.
Automating Wellington's personal voice is not wanted, and it would blur the
line between the project and the person.

---

## 4. Explicitly out of scope: growth hacks

The following are **not** built, scheduled, scripted, or done through
third-party services, now or later:

- automated follow/unfollow, or mass-following influencers or competitors'
  followers;
- automated DMs or comments, auto-replies, auto-likes;
- engagement pods, comment rings, "like-for-like" groups, bots;
- scraping Instagram or LinkedIn (profiles, followers, hashtags, competitors);
- unofficial or private Instagram/LinkedIn APIs, browser automation of the
  apps, or "growth" SaaS that does any of the above;
- buying followers, likes, views or comments.

Why:

1. **Platform terms.** Instagram's Terms of Use forbid accessing or
   collecting information in unauthorized or automated ways without
   permission, and Meta runs teams that detect and block such patterns.
   Meta's earlier Instagram platform policy explicitly barred automated
   likes, follows and comments not initiated by a user, and "like/follow
   exchange" programs. That text is archived, and the current Community
   Guidelines' wording on inauthentic engagement was not re-verified for this
   spec. LinkedIn's API terms restrict use to approved use cases (§3.2).
2. **Account risk.** Inauthentic activity leads to action blocks, reduced
   distribution and disabled accounts. A brand account built over months can
   be lost in a day.
3. **No official endpoint.** The Graph API has no follow or unfollow
   endpoint. Instagram removed follow/unfollow from its legacy API in 2018.
   Any tool offering it uses unofficial access.
4. **Project rules.** The radar reads only official or documented sources
   (SPEC-023 rejected RoleSense for this, and SPEC-039 notes Remotar's terms
   forbid crawling), keeps third-party keys out of URLs and logs, and treats
   readers' data minimally. Growth hacks contradict all three.

### Allowed organic growth playbook

| Action                                                                                                                                           | Who                          | How it ties to this spec                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------- |
| Consistent cadence (§2.7)                                                                                                                        | automated                    | the publisher                                                 |
| Useful niche content: daily top 5, weekly stats                                                                                                  | automated                    | templates §2.6                                                |
| ≤ 5 relevant hashtags                                                                                                                            | automated                    | §2.6 sets                                                     |
| Reels: 10–20 s "top 5 of the week" slideshows                                                                                                    | human-in-the-loop (Phase 2)  | rendered stills; video by hand or later tooling               |
| Replying to comments and DMs                                                                                                                     | **human** (Wellington)       | not automated                                                 |
| Comments on others' posts, collabs with dev creators                                                                                             | **human**                    | manual                                                        |
| **Collaborator posts** (Instagram Collab invites)                                                                                                | **human**                    | set in the app on a published post; out of the API scope here |
| Cross-posting to the LinkedIn page                                                                                                               | human (Phase 0 kit)          | §3.3                                                          |
| Newsletter cross-promotion: digest footer links IG/LinkedIn; posts mention the email alert                                                       | automated copy, human config | `lib/newsletter/digest-email/` footer, catalog strings        |
| Sharing from Wellington's personal profiles                                                                                                      | **human**                    | pt-BR variants in the kit, `utm_medium=manual`                |
| Communities (Discord/Slack/Telegram groups, FrontendBR, tech meetups), sharing a link to `/links` or a weekly post when allowed by the community | **human**                    | `utm_source=community&utm_medium=manual`                      |
| Footer and About link to the profiles                                                                                                            | code                         | `components/site/constants.ts` constants, `SiteFooter`        |

---

## 5. Own link-in-bio page

### Decision: `/links` (en) and `/pt-BR/links` (pt-BR)

- One route, `app/[lang]/links/page.tsx`. It gets both URLs through the
  existing SPEC-021 rewrites (`/links` → `/en/links`, `/pt-BR/links` as is).
  No localized segment, the same decision as SPEC-021.
- Instagram bio URL (single link field):
  `https://remote-engineering-radar.vercel.app/pt-BR/links?utm_source=instagram&utm_medium=bio&utm_campaign=profile`
- LinkedIn page website:
  `https://remote-engineering-radar.vercel.app/links?utm_source=linkedin&utm_medium=bio&utm_campaign=profile`
- A `/from/instagram` alias is **not** added. The UTM already says where the
  visit came from, and an alias is another route to maintain.
- The pt-BR cookie redirect (307 to `/pt-BR/...`) keeps the query string.
  Next passes query parameters through redirects; a test pins it.

### Why not Linktree (or similar)

- **Data control and first-party analytics**: clicks go through the radar's
  own counters (§6), and the attribution survives to the apply click. With a
  third-party hop, the radar sees only "referrer: linktr.ee".
- **No third-party scripts or cookies** on a page the privacy page has to
  describe.
- **Speed**: one hop fewer inside Instagram's in-app browser.
- **Content**: the page can list today's actual jobs, not a static list of
  links.
- **Cost**: Linktree's analytics and custom-domain features sit on paid tiers
  (unverified current pricing). Not needed.

### Content (top to bottom)

```text
┌───────────────────────────────┐  max-w-md, px-5
│ REMOTE ENGINEERING RADAR      │  SiteWordmark
│ Vagas remotas de engenharia,  │  1-line tagline (catalog)
│ filtradas todo dia.           │
├───────────────────────────────┤
│ ▸ Top 5 de 15/12              │  latest published post (§2): title +
│   1. Staff Platform Eng…  ↗   │  its jobs → /pt-BR/jobs/<id>
│   2. Senior Frontend Eng… ↗   │
│   …                           │
├───────────────────────────────┤
│ Vagas novas hoje (37)         │  top 5 fresh jobs, same selection fn
│   Senior Fullstack · Umbrella │  read-only (no dedupe write)
│   …                           │
│   [Ver todas as vagas →]      │  /pt-BR/jobs
├───────────────────────────────┤
│ Por área                      │  44px chips → /pt-BR?focus=engineering,
│ [React] [Cloud & Ops]         │  cloud-ops, mobile, product
│ [Mobile] [Produto]            │
│ Por stack / senioridade       │  → /pt-BR/jobs?technology=React,
│ [TypeScript] [AWS] [Sênior]   │    ?technology=AWS, ?seniority=senior
│ Por país: [Brasil] [LATAM]    │  → /pt-BR?country=brazil|latam
├───────────────────────────────┤
│ Receba vagas por e-mail       │  newsletter CTA → NEXT_PUBLIC_AREA_URL
│ [Assinar alertas →]           │  (+ UTMs), hidden when unset
├───────────────────────────────┤
│ Instagram · LinkedIn · GitHub │  constants in components/site
│ Sobre · Como funciona ·       │  /about, GUIDE_PATH, PRIVACY_PATH
│ Privacidade                   │
└───────────────────────────────┘
```

- The filter links use existing query parameters only:
  `focus`/`country` (indexable views, SPEC-021/#54) and
  `technology`/`seniority` (`app/[lang]/jobs/parse-job-filters.ts`, which
  accepts only known options). There is no new filter logic.
- "Latest published post" reads the newest `published` row of
  `social_posts`. The page cannot branch on `utm_source` server-side (it does
  not read `searchParams`), so the locale decides: `/pt-BR/links` shows the
  newest Instagram post and `/links` the newest LinkedIn post.
- Newsletter: in production the radar's form is hidden (SPEC-040), so the
  CTA links to the members area with UTMs appended
  (`?utm_source=…&utm_medium=…&utm_campaign=…`). Whether the area stores
  them is that repo's concern (Open question 10).

### Rendering and performance

- **Server Component, cached**: the data reader
  `getLinksPageData(locale)` uses `'use cache'` with
  `cacheLife(REPORT_CACHE_LIFE)`, like the other report readers. **The page
  does not read `searchParams`**, so UTM variants share one cached render and
  do not multiply cache keys. That is the cache-key discipline from SPEC-015
  and `parse-job-filters.ts`.
- One small client component, `LinksAttribution`, reads `location.search`
  after mount. It stores the first touch (§6.2), fires `link_in_bio_view`,
  and attaches click handlers that send `link_in_bio_click` with
  `navigator.sendBeacon`. No other client JS. No images except the wordmark
  (text) and inline SVG icons.
- Budget on a mid-range phone over 4G, measured with Lighthouse mobile on
  the preview deploy: **LCP < 1.8 s, CLS < 0.05, INP < 150 ms, total JS
  transferred for the route ≤ framework baseline + 2 KB**.
- **Accessibility**: one `h1`, section `h2`s, 44 px touch targets (the ds
  touch token from SPEC-042 when merged), visible focus, link text that makes
  sense out of context ("Senior Frontend Engineer at Acme", not "↗"),
  external links marked, `prefers-reduced-motion` respected (no animation
  anyway), and contrast from the existing tokens. An axe check runs in the
  component test.

### Indexing decision: `noindex, follow`, not in the sitemap

- The page duplicates the home and jobs pages with less content, and a hub
  of tracking-tagged links is not search material. `noindex` keeps it out of
  results. `follow` lets crawlers still reach the jobs.
- `robots.ts` stays `allow: '/'`. A `Disallow` would stop crawlers from
  seeing the `noindex`.
- It is not added to `app/sitemap.ts`. `canonicalMetadata` is still set (to
  its own clean URL), with `robots: { index: false, follow: true }` in
  `generateMetadata`.

---

## 6. Attribution and analytics

### 6.1 UTM convention

| Param          | Values                                                                             | Rule                                                                   |
| -------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `utm_source`   | `instagram`, `linkedin`, `community`, `newsletter`                                 | lowercase, fixed list                                                  |
| `utm_medium`   | `bio`, `post`, `carousel`, `story`, `reel`, `manual`                               | fixed list; `manual` = shared by a human (personal profile, community) |
| `utm_campaign` | `profile` (bio) · `daily-top-5-YYYY-MM-DD` · `job-<id8>` · `weekly-stats-YYYY-Www` | `[a-z0-9-]{1,64}`; `<id8>` = first 8 hex chars of the job UUID         |
| `utm_content`  | `<post-id8>` or `<post-id8>-<slot>` or a variant name (`dark`, `light`)            | `[a-z0-9-]{1,64}`                                                      |
| `utm_term`     | optional, hashtag-set id for experiments                                           | `[a-z0-9-]{1,32}`                                                      |

Rules:

- Built only by `buildUtmUrl(path, utm)` in `lib/attribution/utm.ts`, which
  validates against the patterns above. No hand-built UTM strings.
- **Never personal data in a UTM**: no emails, names, or handles of people.
- Examples:
  - bio: `/pt-BR/links?utm_source=instagram&utm_medium=bio&utm_campaign=profile`
  - LinkedIn job post:
    `/jobs/3f2a9c1e-…?utm_source=linkedin&utm_medium=post&utm_campaign=job-3f2a9c1e&utm_content=a1b2c3d4`
  - Personal reshare of the digest:
    `/pt-BR/links?utm_source=linkedin&utm_medium=manual&utm_campaign=daily-top-5-2026-12-15&utm_content=a1b2c3d4`

### 6.2 First touch, without a cookie

**Decision: session-scoped first touch in `sessionStorage`**, key
`rer-attribution`. The value holds `source`, `medium`, `campaign`, `content`,
`term` and `landedAt`. It is written once per tab session when the landing
URL has a valid `utm_source` and no value is stored yet.

- Why not a cookie or `localStorage`: a persistent identifier for analytics
  is a non-essential tracker under LGPD and would need a consent banner,
  which the site does not have and does not want. A tab-scoped value tied to
  one visit is the minimum needed to connect "came from Instagram" to "then
  clicked apply" in the same visit, which is the question this spec asks.
- Instagram's in-app browser opens a fresh webview per tap, so one session
  equals one visit from the post. That fits this model.
- Retention: until the tab closes. Nothing is sent to the server except the
  aggregated counters in §6.3.
- Flows:
  - **Post block on `/links`**: a click on a job inside the "latest post"
    block narrows the stored touch to that post: `campaign` and `content`
    become the post's (`daily-top-5-2026-12-15`, `<post-id8>`), and
    `source`/`medium` stay. Later events in the tab are then attributed to
    the post, not to the generic `profile` campaign. This is the only case
    where the stored value changes.
  - **Job view**: the job detail page renders `AttributionBeacon` with
    `event` `job_view` and the job id. It fires only when a first touch is
    stored.
  - **Apply click**: `JobCard.handleViewOriginal` (the job detail page
    renders `JobCard` too) sends `{ jobId, attribution }` to the existing
    `/api/job-clicks`. `attribution` is the stored first touch or omitted.
    The route still increments `jobs.click_count`. When `attribution` is
    valid, it also increments the matching `attribution_daily_counts` row
    (`event='apply_click'`).
  - **Newsletter**: the CTA (on `/links` and wherever the area link
    renders) appends the stored UTMs to the members-area URL, and fires
    `newsletter_cta_click`. If the radar's own form is ever enabled, the
    subscribe request carries the same `attribution`. Storing it on
    `newsletter_subscriptions` is deferred: no column is added until the form
    is live (YAGNI).
- The ATS URL is **not** modified. The radar does not add its own UTMs to
  employers' links. Some ATS reject unknown parameters, and the employer's
  analytics is not the radar's to shape (Open question 11).

### 6.3 Event taxonomy

Events go to **two existing places**. Nothing new is added to the vendor
list.

1. **`attribution_daily_counts`** (first party, Postgres): only events
   **with a social first touch**, aggregated per day. It is the source of
   truth for per-post and per-job reporting. Ad blockers do not affect it,
   because it is a same-origin request.
2. **GA4** (`gtag('event', …)` only when `window.gtag` exists, i.e. GA4 is
   configured and in production): the same events with the same properties,
   for funnels in the GA UI. GA4 already attributes sessions by UTM on its
   own page view.

Vercel Analytics is not added. It is not installed, and its custom events
are a paid-plan feature (unverified, not adopted).

| Event                  | Fired when                                      | Properties                                                                                                                | Sink                             |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `link_in_bio_view`     | `/links` mounts                                 | source, medium, campaign, content, locale                                                                                 | DB + GA4                         |
| `link_in_bio_click`    | a link on `/links` is clicked                   | + `target` (`job`, `post`, `lane`, `stack`, `newsletter`, `social`, `about`), `job_id?`, `position` (1-based), `post_id?` | DB + GA4                         |
| `job_view`             | job detail mounts **with** a stored first touch | source, medium, campaign, content, `job_id`, `lane` (`roleFocus[0]`), locale                                              | DB + GA4                         |
| `apply_click`          | "View original" clicked                         | as `job_view` + `position?`                                                                                               | DB (via `/api/job-clicks`) + GA4 |
| `newsletter_cta_click` | newsletter CTA clicked                          | source, medium, campaign, content, locale                                                                                 | DB + GA4                         |
| `share_click`          | not built                                       | Web Share is a future idea; listed so the name is reserved                                                                | —                                |

**Endpoint**: `POST /api/attribution-events`. The JSON body has `event`,
`attribution`, `locale`, and optional `jobId`, `postId`, `target` and
`position`.

- Validation in `lib/attribution/parse-attribution-event.ts`: `event` in the
  table above, each UTM field matches §6.1, `jobId` matches `JOB_ID_PATTERN`,
  `position` is 1–50, `locale` is in `LOCALES`. Anything invalid → `400` and
  no write.
- It upserts one row per day and dimension: `INSERT … ON CONFLICT` on the
  primary key (day, event, the four UTM fields, target, post id, job id,
  locale) `DO UPDATE SET count = count + 1`. `position` goes to GA4 only, so
  it does not multiply rows.
- It stores no IP, user agent, referrer or timestamp finer than the day.
  `proxy.ts` already strips `user-agent` on `/`. This endpoint never reads
  it.
- Abuse: counts are indicative, the same as `click_count` today. The
  allowlisted values keep the cardinality (rows) bounded. A Vercel firewall
  rate rule can be added if abuse shows up (free tier rules; verify).
- Retention: rows older than **400 days** are deleted by the daily
  `social:check-token` run (a constant, `ATTRIBUTION_RETENTION_DAYS`).

`link_in_bio_view` uses `sendBeacon` on mount. Bots that do not run JS do
not count, which is what we want.

### 6.4 Reporting

**Decision: a script, not a page.** The radar has no auth for an admin page
(members area auth is a separate app), and a public stats page would leak
the funnel. `pnpm social:report` runs weekly (Mondays, in `social.yml`) and
writes Markdown to the step summary and the log, the same pattern as
`pnpm metrics:sources`.

Per post (last 4 weeks):

```sql
select p.slot_key, p.kind, p.permalink,
       sum(c.count) filter (where c.event = 'link_in_bio_click' ) as bio_clicks,
       sum(c.count) filter (where c.event = 'job_view'          ) as job_views,
       sum(c.count) filter (where c.event = 'apply_click'       ) as apply_clicks,
       max(i.value) filter (where i.metric = 'reach')             as reach,
       max(i.value) filter (where i.metric = 'saved')             as saves
from social_posts p
left join attribution_daily_counts c
  on c.campaign = p.campaign or c.post_id = p.id::text
left join social_post_insights i on i.post_id = p.id
where p.status = 'published' and p.published_at > now() - interval '28 days'
group by p.id
order by p.published_at desc;
```

Per job (which posted jobs drove applies):

```sql
select c.job_id, j.title, co.name as company,
       sum(c.count) filter (where c.event = 'apply_click') as apply_clicks,
       sum(c.count) filter (where c.event = 'job_view')    as job_views
from attribution_daily_counts c
left join jobs j on j.id::text = c.job_id
left join companies co on co.id = j.company_id
where c.day > current_date - 28 and c.job_id <> ''
group by c.job_id, j.title, co.name
order by apply_clicks desc nulls last
limit 20;
```

Plus totals per `source × medium` per week. The Instagram bio campaign
(`profile`) is broken down by `link_in_bio_click.target`/`post_id`. That is
how a bio visit is attributed to a specific post: by which post block on
`/links` the reader clicked.

Cadence: weekly summary in Actions. Monthly, Wellington reviews it with the
success metrics in §1. Decisions from that review go into a follow-up
spec.

### 6.5 Instagram Insights (Phase 2)

Pulled daily for posts published in the last 14 days, and stored in
`social_post_insights`:

- Media insights: `reach`, `views` (replaces `impressions`, which is
  deprecated for media created on or after 2024-07-02 as of 2025-04-21),
  `saved`, `shares`, `likes`, `comments`, `total_interactions`.
- Account insights (`profile_views` / `profile_visits`, `website_clicks` /
  profile link taps, `follows`, `reach`) are fetched when
  `pnpm social:report` runs and printed in the weekly summary. They are not
  stored in Phase 2. A table is added only if trends beyond the API's own
  lookback are needed. **Names vary by API version and the 2025 deprecations; the exact
  metric names are verified against the live reference in Phase 2 before
  coding.** An empty data set means "unavailable", not zero.
- Correlation: the weekly report joins reach/saves with bio clicks and
  applies by campaign. That is enough to compare the `am` and `pm` slots and
  the digest and single formats.

### 6.6 Known limitations

- **Instagram in-app browser**: Instagram does not let captions link, so
  every Instagram visit lands through the bio with `utm_campaign=profile`.
  Per-post attribution therefore depends on which block was clicked on
  `/links`. People who go straight to the site are not attributed.
- **Referrer**: the in-app browser often sends no `Referer`. That is why
  UTMs, not referrers, are the signal.
- **Ad blockers** block GA4. The first-party counters are not affected.
- **iOS**: storage partitioning and Link Tracking Protection in Safari's
  private modes may strip known tracking parameters on some navigations
  (behavior unverified for `utm_*`, which Apple has so far left alone).
  Sessions still count in the DB when the page is reached with UTMs.
- **Session scope**: a visitor who returns days later without UTMs is not
  attributed. That is accepted for privacy.
- Counters are not deduplicated per person. Two taps are two counts.

### 6.7 Privacy and LGPD

- No new cookie. `sessionStorage` lives in the tab only, and the counters
  are anonymous aggregates. Under that design no consent banner is needed.
  **Wellington confirms that reading before Phase 0 ships** (Open question
  12).
- The privacy page (`lib/i18n/editorial.ts`, both locales) is updated in the
  same PR. "View original … sends the job id only" becomes "sends the job id
  and, if you arrived from one of our social posts, which post it was". A new
  paragraph describes `sessionStorage` and the anonymous counters, and the
  Instagram/LinkedIn profiles are added as third parties only when linked
  (no embeds, no pixels).
- No Meta Pixel and no LinkedIn Insight Tag. They are not needed for organic
  posting, and they would require consent.
- No IP handling: the endpoint does not read or store it. Vercel's platform
  logs are outside the app's control and already disclosed by hosting.

---

## 7. Module layout

```text
lib/social/
  constants.ts                    # SOCIAL_* rules, lanes, allowlist, blocklist, slots, caps
  types.ts                        # SocialPost, SocialPostStatus, Slot, Snapshot
  selection/
    select-social-jobs.ts         # pure: candidates + history → items (§2.4)
    select-social-jobs.test.ts
  dedupe-key/
    dedupe-key.ts                 # normalizeCompanyName|normalizeJobTitle
    dedupe-key.test.ts
  captions/
    captions.ts                   # per-locale templates (§2.6)
    captions.test.ts
  hashtags/
    constants.ts
    pick-hashtags.ts
    pick-hashtags.test.ts
  cards/
    constants.ts                  # hex tokens, sizes
    fonts/                        # Inter latin TTF + LICENSE
    JobPostCard.tsx  DigestSlides.tsx  StatsCard.tsx   # Satori JSX
    render-card.ts                # ImageResponse → PNG → sharp JPEG
    render-card.test.ts
  instagram/
    graph-client.ts               # fetch wrapper: version, token stripping, error classification
    graph-client.test.ts          # contract tests with recorded fixtures
    publish-post.ts               # state machine transitions (§2.10)
    publish-post.test.ts
    fixtures/                     # recorded Graph responses, no tokens
  linkedin/                       # Phase 3 only
  planner/
    plan-slot.ts
    plan-slot.test.ts
lib/attribution/
  utm.ts  utm.test.ts             # buildUtmUrl, parseUtm
  parse-attribution-event.ts (+ test)
  first-touch.ts (+ test)         # sessionStorage read/write
lib/db/repositories/
  social-repository.ts (+ test)   # candidates, posts, items, settings
  attribution-repository.ts (+ test)
app/api/social/cards/[postId]/[slide]/route.tsx (+ test)
app/api/attribution-events/route.ts (+ test)
app/[lang]/links/page.tsx (+ test)
components/attribution/LinksAttribution/LinksAttribution.tsx (+ test)
components/attribution/AttributionBeacon/AttributionBeacon.tsx (+ test)
scripts/social-run.ts  social-report.ts  social-check-token.ts  social-kit.ts (+ tests)
.github/workflows/social.yml
```

This follows the repo rules: one primary export per file, tested units in
their own folder, constants in `constants.ts`, type-only files named
`types.ts`, and no single-symbol barrels.

---

## 8. Env vars and secrets (names only)

| Name                                                    | Kind       | Where                                  | Phase | Notes                                                 |
| ------------------------------------------------------- | ---------- | -------------------------------------- | ----- | ----------------------------------------------------- |
| `SOCIAL_ENABLED`                                        | variable   | GitHub Actions, `production-ingestion` | 1     | `true` to allow posting (env half of the kill switch) |
| `SOCIAL_MODE`                                           | variable   | GitHub Actions, `production-ingestion` | 1     | `dry-run` (default) \| `approval` \| `auto`           |
| `INSTAGRAM_ACCESS_TOKEN`                                | **secret** | GitHub Actions, `production-ingestion` | 1     | long-lived or system-user token                       |
| `INSTAGRAM_USER_ID`                                     | variable   | GitHub Actions                         | 1     | IG professional account id                            |
| `FACEBOOK_PAGE_ID`                                      | variable   | GitHub Actions                         | 1     | linked Page id                                        |
| `META_APP_ID`                                           | variable   | GitHub Actions                         | 1     | for `debug_token`                                     |
| `META_APP_SECRET`                                       | **secret** | GitHub Actions                         | 1     | for `debug_token` and token exchange                  |
| `META_GRAPH_API_VERSION`                                | variable   | GitHub Actions                         | 1     | pinned, e.g. `vNN.0`                                  |
| `LINKEDIN_ACCESS_TOKEN`                                 | **secret** | GitHub Actions                         | 3     | only if API access is approved                        |
| `LINKEDIN_ORGANIZATION_ID`                              | variable   | GitHub Actions                         | 3     | page URN id                                           |
| `LINKEDIN_CLIENT_ID`                                    | variable   | GitHub Actions                         | 3     |                                                       |
| `LINKEDIN_CLIENT_SECRET`                                | **secret** | GitHub Actions                         | 3     |                                                       |
| `LINKEDIN_API_VERSION`                                  | variable   | GitHub Actions                         | 3     | `YYYYMM`                                              |
| `DATABASE_URL`, `SENTRY_DSN`, `SITE_URL`                | existing   | GitHub Actions / Vercel                | —     | reused, unchanged                                     |
| `NEXT_PUBLIC_AREA_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` | existing   | Vercel                                 | —     | reused by `/links` and GA4 events                     |

No new Vercel variable is needed. Social profile URLs are constants in
`components/site/constants.ts`. `.env.example` documents the new names as
empty placeholders, with the same comment style as existing entries.

---

## 9. Phases and milestones

Order and dependencies: **0 → 1 → 2**. Phase 3 is independent of 2 and
gated on Open question 8. Each phase is one PR (Phase 0 may be two: data
and attribution, then cards and kit), merged by Wellington.

### Phase 0: manual-first (no external API)

Scope: migration (§2.10 models, all channels paused), `lib/attribution/*`,
`/api/attribution-events`, `/api/job-clicks` attribution, `/links` and
`/pt-BR/links`, card renderer and route, selection, captions, hashtags,
`pnpm social:kit` producing **both** a LinkedIn weekly kit and an Instagram
draft (`mode='manual'`) for Wellington to post by hand, `pnpm social:report`,
privacy copy, footer social links, and `sharp` as a direct, exactly pinned
dependency (§2.3).

Acceptance:

- RED → GREEN unit tests for selection, dedupe key, captions, hashtags, UTM
  builder and parser, event parser, first touch (§10).
- `/pt-BR/links` on the preview deploy: `noindex, follow`, not in
  `sitemap.xml`, Lighthouse budget met, axe clean.
- `curl` the card route for a kit post: `200 image/jpeg`, 1080×1350,
  < 8 MB.
- A visit to `/pt-BR/links?utm_source=instagram&utm_medium=bio&utm_campaign=profile`,
  then a job, then "View original", increments `link_in_bio_view`,
  `link_in_bio_click`, `job_view` and `apply_click` rows (checked on the
  preview with a branch DB).
- The weekly kit issue renders images and captions; posting by hand and
  approving marks the post `published`.
- Effort: **3–4 days**.

### Phase 1: Instagram auto-publishing behind dry run and approval

Scope: `lib/social/instagram/*`, `social.yml`, `social:run`,
`social:check-token` and the token runbook.

Rollout:

1. `SOCIAL_MODE=dry-run`, `SOCIAL_ENABLED=true` for **1 week**: no Meta
   writes. Review the step summaries daily, then tune `SOCIAL_MIN_SCORE` from
   the score distribution.
2. `SOCIAL_MODE=approval`, `resume` instagram: **≥ 2 weeks / ≥ 10 approved
   posts**.
3. `SOCIAL_MODE=auto` only when: 10 consecutive approved posts with no edits
   wanted, 0 failed publishes in the last 7 days, and the token check has
   alerted correctly at least once (forced in a test).

Acceptance:

- Contract tests pass against recorded fixtures for single, carousel,
  `ERROR`, `EXPIRED`, `IN_PROGRESS` timeout, code 190, quota reached and
  reconcile-after-timeout.
- Rerunning the same cron slot twice creates one post (unique `slot_key`).
- Killing the run after `media_publish` and rerunning adopts the media via
  reconcile, with no second post.
- `SOCIAL_ENABLED` unset → exit 0, no DB writes. `paused` → no Meta calls.
- First approved real post published on the account, with permalink stored.
- Effort: **3–5 days**, plus Meta setup time (Wellington).

Rollback: `operation=pause` (seconds) or unset `SOCIAL_ENABLED`. Disabling
the workflow in the Actions UI also stops it. The tables stay; reverting the
code PR is safe because nothing else reads them. Published posts are deleted
by hand in the app if needed. The API publishes but does not edit.

### Phase 2: insights, stats cards, stories, Reels

Scope: `social_post_insights` sync, the weekly `stats` card, account
insights in the report, Stories (`media_type=STORIES`, verify support) and
Reels. Video rendering needs a tool the repo does not have (ffmpeg on the
runner is free on GitHub-hosted runners; a decision for that PR). Until
then, Reels are made by hand from the rendered stills.

Acceptance: insights for posts in the last 14 days stored daily, the report
shows reach/saves next to clicks, the stats card has a snapshot test, and
Reels are published at least once through the API (if built).

Effort: **3–4 days** (without video tooling).

### Phase 3: LinkedIn API (only if approved)

Gate: Open question 8 answered "yes, apply as a legal entity", Development
tier granted.

Scope: `lib/social/linkedin/*` (Images API upload, Posts API), the same
state machine with `channel='linkedin'`, and token reminders.

Acceptance: as Phase 1, with LinkedIn fixtures. Standard tier is requested
with a screen recording once the flow works.

Effort: **2–3 days** after approval, plus an unknown review time.

---

## 10. Testing and eval plan

Test environment: Node for `lib/`, routes and scripts. The jsdom docblock is
used only for components (repo rule). Fixtures, factories and builders
follow the repo's classification. Strings in tests come from fixtures or
constants.

| Unit                             | Kind                                                                | Cases                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `selectSocialJobs`               | unit (pure)                                                         | score threshold; freshness window; lane allowlist (recruiting/annotation out); source allowlist (himalayas out); staffing out; blocklist; already-posted job id; **same role from another source (same dedupe key, new id) skipped**; one per company; ≤3 per lane; ≤2 per main stack; Brazil/LATAM guarantee; fewer than 3 → `not_enough_jobs`; deterministic order |
| `dedupeKey`                      | unit                                                                | uses SPEC-008 normalizers; punctuation/case variants collide; different titles don't                                                                                                                                                                                                                                                                                 |
| captions                         | unit + inline snapshot                                              | both locales; truncation at word boundary; verbatim title/company escaping; source label always named; disclaimer present; no URL in IG captions; ≤ 1,000 chars; fingerprint last line                                                                                                                                                                               |
| hashtags                         | unit                                                                | ≤ 5; deterministic rotation; lane/tech mapping                                                                                                                                                                                                                                                                                                                       |
| card render                      | snapshot                                                            | `render-card.test.ts` renders each template from a fixture snapshot and asserts JPEG magic bytes, exact dimensions, < 8 MB, and a perceptual hash against a committed baseline (tolerance for font antialiasing); long title and long company fixtures                                                                                                               |
| card route                       | route                                                               | 404 for an unknown id, a `failed` post, or an unpublished post older than 30 days; headers (`image/jpeg`, `immutable`, `noindex`); renders from snapshot even when the live job changed                                                                                                                                                                              |
| Graph client                     | contract                                                            | recorded fixtures (no tokens) for create container, status poll sequences, carousel children, publish, permalink, `content_publishing_limit`, error codes 1/2/4/9/10/17/32/190/613; asserts request shape (endpoint, params, version) and error classification; token never appears in thrown messages or logged URLs                                                |
| `publishPost`                    | unit with fake client + PGlite DB (`lib/db/test/create-test-db.ts`) | full state machine; conditional transitions; resume from `container_created`; reconcile; dead letter at 5 attempts; auto-pause on 190; carousel slide drop and re-render; approval required when mode is `approval`                                                                                                                                                  |
| `planSlot`                       | unit + DB                                                           | unique `slot_key` under double run; stale ingest wait; cutoff skip; released items on failure                                                                                                                                                                                                                                                                        |
| UTM / event parser               | unit                                                                | each pattern; rejects emails and over-long values; unknown event → 400                                                                                                                                                                                                                                                                                               |
| `/api/attribution-events`        | route                                                               | 400s; upsert increments; no IP/UA read                                                                                                                                                                                                                                                                                                                               |
| `/api/job-clicks`                | route (extend existing test)                                        | still works with `{ jobId }` only; with valid attribution increments both; invalid attribution ignored, not 400 (backward compatible)                                                                                                                                                                                                                                |
| `/links` page                    | component (jsdom)                                                   | `noindex`; sections; filter links point at existing params; newsletter CTA hidden without `NEXT_PUBLIC_AREA_URL`; UTMs appended to the area link; axe                                                                                                                                                                                                                |
| `LinksAttribution` / first touch | component                                                           | stores first touch once; ignores invalid UTMs; sends beacon payloads                                                                                                                                                                                                                                                                                                 |
| `social-run` script              | script test (like `send-newsletter.test.ts`)                        | `SOCIAL_ENABLED` gate; dry run writes no Meta call; step summary content                                                                                                                                                                                                                                                                                             |
| workflow                         | `scripts/ingest-workflow.test.ts` pattern                           | `social.yml` uses `production-ingestion`, concurrency group, no `db:deploy`                                                                                                                                                                                                                                                                                          |

**Dry-run end-to-end** (Phase 1, before approval mode): run
`pnpm social:run --dry-run` against a local DB filled by `pnpm ingest`, with `pnpm dev`
serving cards. Check the printed plan by hand against `/jobs`.

**Manual verification checklist** (each phase's PR description):

- [ ] Card text readable on a phone at 100 % (title, company, stack).
- [ ] No company logo, no trademark misuse, source named.
- [ ] Caption: correct job, company, stack, geography; disclaimer; ≤ 5 tags.
- [ ] Every job in the post is active and remote on the radar right now.
- [ ] The bio link opens `/pt-BR/links` in the Instagram in-app browser on
      iOS and Android; the latest post block is on top.
- [ ] Tapping through to "View original" increments the counters
      (`social:report`).
- [ ] `view-source` of `/links` shows `noindex`; `sitemap.xml` doesn't list it.
- [ ] Kill switch: `pause` stops the next run before any Meta call.
- [ ] No token in logs, issues, step summaries or Sentry events.

---

## 11. Risks and mitigations

| Risk                                                                     | Mitigation                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Meta API or policy changes (limits, permissions, insights metrics)       | pinned `META_GRAPH_API_VERSION`; runtime `content_publishing_limit` instead of hardcoded quota; contract fixtures make breaks visible; Meta's changelog reviewed when bumping                                                                          |
| Token expiry                                                             | expiry stored and alerted at 14/7/3 days; code 190 auto-pauses; runbook                                                                                                                                                                                |
| Account flagged as spam                                                  | ≤ 2 posts/day; no engagement automation (§4); captions with real content, not link spam; human replies                                                                                                                                                 |
| Duplicate posts                                                          | unique `slot_key`, unique `(channel, job_id)`, unique `(channel, dedupe_key)`, conditional transitions, reconcile before re-publish                                                                                                                    |
| Poor image rendering (fonts, overflow, long titles)                      | fixed fonts; truncation; snapshot tests with long fixtures; approval mode before auto                                                                                                                                                                  |
| Expired or changed job promoted                                          | snapshot at plan, re-check at publish, drop or skip                                                                                                                                                                                                    |
| **Redistribution terms of sources**                                      | only `greenhouse`, `ashby` and `lever` are posted (`SOCIAL_SOURCE_ALLOWLIST`); see [§11.1](#111-source-terms) and Open question 6                                                                                                                      |
| Company names, logos, trademarks                                         | names used nominatively to identify the employer; **no logos** on cards (avoids implying endorsement; Remote OK explicitly forbids its logo); a company can ask to be excluded → `SOCIAL_COMPANY_BLOCKLIST`; disclaimer that the radar doesn't recruit |
| AI-generated copy inaccuracies                                           | no LLM in captions; templates fill fields from the snapshot only; if an LLM is ever added, it's a separate spec with an eval                                                                                                                           |
| Salary inaccuracy                                                        | no salary shown or inferred; the field does not exist                                                                                                                                                                                                  |
| Score misread as a quality judgment                                      | the card says "score", the guide page (`/how-it-works`) explains it; Open question 5 can drop it from cards                                                                                                                                            |
| Vercel Hobby plan is for non-commercial use (unverified current wording) | the radar is a non-commercial personal project with no ads (SPEC-038). If the project becomes commercial, that is a paid-plan decision for Wellington                                                                                                  |
| Supabase writes from public counters (SPEC-015 egress lesson)            | aggregated upserts (1 row per day×dimension), bounded cardinality, 400-day retention; measure after Phase 0 with the SPEC-015 `pg_stat_statements` query                                                                                               |
| LinkedIn application rejected                                            | Phase 0 manual kit is the plan of record; Phase 3 optional                                                                                                                                                                                             |
| GitHub Actions cron delay (schedules can start late under load)          | slots have a window until the cutoff; idempotent reruns                                                                                                                                                                                                |

### 11.1 Source terms

What each source's terms say about showing its jobs elsewhere, and the
decision for social posts:

| Source                                                 | What the terms say                                                                                                                                                                                                                                                          | Social decision                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Himalayas                                              | API terms §113(c): "Show the jobs only on sites and apps you operate. Do not pass them on to third parties, such as other job boards, aggregators, job search engines, Google Jobs or LinkedIn Jobs". §113(a) requires Himalayas' `applicationLink` for every apply action. | **Excluded.** Posting on Instagram or LinkedIn is at least arguably passing jobs to a third party. |
| Jobicy                                                 | Public access asks to "preserve public source attribution and returned URLs". Commercial keys drop attribution.                                                                                                                                                             | Excluded until the attribution rule for social posts is confirmed.                                 |
| Jooble                                                 | Partner API meant for republishing with a link back (SPEC-039). Social redistribution not confirmed.                                                                                                                                                                        | Excluded.                                                                                          |
| Remote OK                                              | API notice: link back with a followed link, mention Remote OK, no logo without permission. Not a current source (SPEC-017 open).                                                                                                                                            | n/a                                                                                                |
| GetOnBrd, Hacker News, FrontendBR, Quave, Y Combinator | Not checked for this spec.                                                                                                                                                                                                                                                  | Excluded until checked.                                                                            |
| Greenhouse, Ashby, Lever                               | The employer's own public board, published to be shared. The card links back through the radar to the original posting.                                                                                                                                                     | **Allowed.**                                                                                       |

---

## 12. Costs

| Item                                                                   | Cost                                                                             | Status                        |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------- |
| Instagram Graph API, Meta developer app (Standard Access, own account) | free                                                                             | adopted                       |
| LinkedIn page; Community Management API                                | free (approval required)                                                         | page adopted; API conditional |
| GitHub Actions minutes                                                 | free for public repositories (the repo is public, AGPL-3.0)                      | adopted                       |
| Vercel Hobby: card route invocations and `/links`                      | within the free allowance at ≤ 10 renders/day (unverified limits; monitor usage) | adopted                       |
| Supabase Postgres: new tables, small writes                            | within current plan (verify usage after Phase 0)                                 | adopted                       |
| GA4, Sentry                                                            | existing, free tiers                                                             | adopted                       |
| `sharp`, Inter (OFL)                                                   | free, open source                                                                | adopted                       |
| Vercel Blob, Supabase Storage for images                               | usage-billed beyond free allowance                                               | **paid risk, not adopted**    |
| Vercel Analytics custom events                                         | paid-plan feature (unverified)                                                   | **paid, not adopted**         |
| Linktree Pro or similar                                                | paid tiers                                                                       | **paid, not adopted**         |
| Schedulers (Buffer, Later, Hootsuite, Metricool)                       | paid for API publishing / multi-channel                                          | **paid, not adopted**         |
| Meta or LinkedIn ads, boosted posts                                    | paid                                                                             | **out of scope**              |

**Nothing paid is adopted without Wellington's explicit OK.** No step in this
spec asked for payment or a card. If Meta or LinkedIn setup asks for one, stop
and record it here.

---

## 13. Open questions for Wellington

Each has a recommended default. The spec assumes the default until answered.

1. **Instagram handle?** Default: `@remoteengineeringradar`, if free;
   fallback `@remote.eng.radar`.
2. **Instagram account language: pt-BR only?** Default: yes (§2.5). English
   on LinkedIn.
3. **Token type: system user (preferred) or 60-day user token?** Default:
   try a system user in Business Suite at setup; fall back to the 60-day
   token with reminders.
4. **Cadence: 5 digests + 2 singles per week?** Default: yes for Phase 1;
   revisit with Insights after 4 weeks.
5. **Show the score on cards?** Default: yes, labelled "score", because it
   is the radar's distinctive signal. Drop it if readers misread it.
6. **Expand `SOCIAL_SOURCE_ALLOWLIST` beyond Greenhouse/Ashby/Lever?**
   Default: no, until each source's terms are read and quoted in this spec.
   Himalayas stays excluded per its §113(c).
7. **Start Phase 1 in approval mode, with GitHub issues as the review
   queue?** Default: yes. Auto mode only after the §9 exit criteria.
8. **LinkedIn API: apply as a registered legal entity, with a business email
   domain?** Default: **no**. Stay on the Phase 0 manual kit. LinkedIn states
   the API is only for registered legal organizations, and personal emails
   fail vetting.
9. **Weekly stats card on Saturdays (Phase 2)?** Default: yes, light theme,
   no salary.
10. **Should the members area store UTMs on sign-up?** Default: not in this
    spec. Count `newsletter_cta_click` here, and open a separate area-repo
    spec if wanted.
11. **Add `utm_source=remote-engineering-radar` to outbound ATS links?**
    Default: no (§6.2).
12. **Confirm the no-cookie, no-banner reading of LGPD for session-scoped
    attribution plus anonymous aggregates?** Default: yes, with the privacy
    page updated in the same PR.
13. **Card theme: dark on Instagram, light for stats?** Default: yes.
14. **Excluded lanes: confirm `annotation` is off along with
    `recruiting`?** Default: yes.

---

## 14. References

Checked on 2026-12-14. Meta's developer site refused direct fetches from this
environment, so Meta facts come from its pages as indexed by search, and
conflicts are noted inline.

Meta / Instagram:

- Content publishing guide (flow, carousels, limits; states both 100 and 50
  posts/24 h): <https://developers.facebook.com/docs/instagram-platform/content-publishing/>
- IG User Media (JPEG, 8 MB, 4:5–1.91:1, 400 containers/24 h, 24 h expiry):
  <https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media>
- IG User Media Publish (50 posts/24 h):
  <https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media_publish>
- IG User Content Publishing Limit (`quota_total` 50, 86,400 s window):
  <https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit>
- App Review for Instagram API (Standard Access for own accounts, no review;
  Advanced Access needs review and Business Verification):
  <https://developers.facebook.com/docs/instagram-platform/app-review>
- Instagram Platform overview (both login paths support publishing; Page
  required for Facebook Login; 1 h → 60-day tokens):
  <https://developers.facebook.com/documentation/instagram-platform/overview>
- Instagram API with Facebook Login:
  <https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login>
- Business Login for Instagram (refresh endpoint):
  <https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login>
- Migration to unified login (system user tokens):
  <https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/migration-guide>
- Media insights (`impressions` deprecation, `views`):
  <https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights/>
- Account insights:
  <https://developers.facebook.com/docs/instagram-platform/api-reference/instagram-user/insights>
- Instagram Platform changelog:
  <https://developers.facebook.com/docs/instagram-platform/changelog>
- Graph API rate limiting (BUC):
  <https://developers.facebook.com/docs/graph-api/overview/rate-limiting/>
- Instagram Terms of Use: <https://help.instagram.com/581066165581870>
- Meta automated data collection terms:
  <https://developers.facebook.com/documentation/development/terms-and-policies/automated-data-collection>
- Archived 2013 Instagram API terms (automated likes/follows):
  <https://webarchive.library.unt.edu/web/20130105044058/http://instagram.com/about/legal/terms/api>
- Legacy API follow/unfollow removal (2018):
  <https://techcrunch.com/2018/04/02/instagram-api-limit/>
- Five-hashtag cap (December 2025):
  <https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/>,
  <https://betanews.com/2025/12/19/instagram-puts-a-limit-on-hashtag-usage/>
- Third-party, unverified (quota error code 2207042, 3:4 in-app):
  <https://adaptlypost.com/blog/content-publishing-limit-instagram-api>,
  <https://adaptlypost.com/blog/instagram-api-image-requirements>

LinkedIn (fetched directly):

- Increasing access (tiers, Development tier limits, 12 months):
  <https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access>
- Community Management app review (legal organizations only, business
  email, page super admin, screen recording):
  <https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review>
- Community Management overview:
  <https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview>
- Posts API (`w_organization_social`, page roles):
  <https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api>
- Refresh tokens (60-day access, 365-day refresh for approved MDP partners):
  <https://learn.microsoft.com/en-us/linkedin/shared/authentication/programmatic-refresh-tokens>
- Rate limits (24 h, reset midnight UTC, 429):
  <https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits>
- Share on LinkedIn (`w_member_social`, personal posting, out of scope):
  <https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin>

Job sources (fetched directly):

- Himalayas terms, §113 API conditions: <https://himalayas.app/terms>
- Jobicy API README (attribution for public access):
  <https://github.com/Jobicy/remote-jobs-api>
- Remote OK API `legal` notice: <https://remoteok.com/api>

Next.js (local docs, Next 16.4.5):

- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/image-response.md`
  (PNG output, flexbox-only, 500 KB bundle limit, ttf/otf/woff fonts)

Unverified, flagged inline: exact container `status_code` values as of today,
Graph error subcodes, the caption character cap, Vercel Hobby and Blob limits
and terms, system-user token lifetime, current account-insight metric names,
Safari parameter stripping, Linktree and Vercel Analytics pricing, and the
claim that personal-profile posts outreach company pages (practitioner
consensus).

---

## Eval commands (per implementation PR)

```bash
pnpm test
pnpm check
pnpm quality
pnpm social:run --dry-run    # Phase 1+
```
