# Remote Engineering Radar — spec suite

Eval-driven build, executed **one spec at a time**. All code, comments, test names,
commit messages, and documentation are in **English**.

Execution order: `001` → `002` → `003` → … → `014` (see project brief). Specs
numbered `015` and above were added after that run and are independent of each other,
except that SPEC-015 Part 1 now extends SPEC-016 rather than preceding it.

Completed:

- [SPEC-001](001-repository-infrastructure.md) — repository and infrastructure
- [SPEC-002](002-job-domain-model.md) — job domain model
- [SPEC-003](003-greenhouse-adapter.md) — Greenhouse adapter
- [SPEC-004](004-ashby-adapter.md) — Ashby adapter
- [SPEC-005](005-hacker-news-adapter.md) — Hacker News adapter
- [SPEC-006](006-job-relevance-classifier.md) — job relevance classifier
- [SPEC-007](007-job-scoring.md) — job scoring
- [SPEC-008](008-deduplication.md) — deduplication
- [SPEC-009](009-company-hiring-signals.md) — company hiring signals
- [SPEC-010](010-public-report.md) — public report homepage
- [SPEC-011](011-jobs-page.md) — jobs page
- [SPEC-012](012-company-page.md) — companies page
- [SPEC-013](013-automated-ingestion.md) — automated ingestion
- [SPEC-014](014-observability.md) — observability (GA4, Sentry, UptimeRobot)
- [SPEC-016](016-cloud-ops-focus.md) — Cloud & Ops as a second tracked focus
- [SPEC-023](023-rolesense-source.md) — why RoleSense is not ingestible

Open:

- [SPEC-015](015-technology-prominence-and-egress.md) — technology prominence (Part 1,
  extends SPEC-016's vocabulary) and egress attribution (Part 2)
- [SPEC-015](015-design-system-about-and-cache-hardening.md) — design system, About page,
  cache-key hardening
- [SPEC-017](017-remoteok-source.md) — Remote OK source (and why Tecla is not ingestible)

Open:

- [SPEC-018](018-toolchain-upgrade-node-24-typescript-7.md) — toolchain upgrade: Node 24,
  TypeScript 6 (7 blocked by typescript-eslint), Vitest 5
- [SPEC-019](019-multilingual-classification.md) — multilingual job classification,
  starting with Portuguese (two PRs; depends on PR #48)
- [SPEC-020](020-companies-payload-and-software-track.md) — lighter companies page,
  software-only React Engineering track, fewer obvious non-tech jobs
- [SPEC-021](021-localized-urls.md) — localized URLs (`/pt-BR/...`) with server-rendered
  Portuguese, hreflang alternates, and a localized sitemap
- [SPEC-022](022-lane-strategies.md) — lane strategies (React chip is not `software`;
  Mobile; title-anchor / veto; classification adapters, not source adapters)
- [SPEC-023](023-lane-rules.md) — lane rules (a lane is a list of rules that must all
  pass)
- [SPEC-024](024-ats-board-discovery.md) — ATS board discovery (versioned seed boards,
  per-board failure isolation, automatic discovery in the ingest, direct board wins
  over the aggregator)
- [SPEC-029](029-design-system-package.md) — design-system package `@oliveiraswell/ds`
- [SPEC-030](030-graphql-read-api.md) — read-only GraphQL API for the members area
- [SPEC-031](031-area-link.md) — header link to the members area
- [SPEC-033](033-save-job-link.md) — "Save to my area" link on the job detail page
- [SPEC-034](034-member-newsletter-api.md) — newsletter subscriptions for members-area users
- [SPEC-035](035-recruiting-lane.md) — recruiting lane, recruiter sources and its eval
- [SPEC-036](036-himalayas-last.md) — Himalayas as the source of last resort
- [SPEC-037](037-brazil-hybrid-onsite.md) — hybrid and on-site roles in Brazil behind the work model filter
- [SPEC-038](038-remove-adsense.md) — remove Google AdSense (supersedes 028)
- [SPEC-039](039-jooble-brazil-recruiting.md) — Jooble partner API for Brazilian recruiting roles
- [SPEC-040](040-email-sending-domain.md) — verified sending domain for the daily job email
- [SPEC-041](041-ingest-raw-pages.md) — raw ingest pages and dry-run replay
- [SPEC-044](044-ds-release-pipeline.md) — design-system release pipeline (Changesets change entries, release-note lint, Version Packages PR, npm publish on merge to `main`)
- [SPEC-046](046-ds-adoption-gym-coach-binterview.md) — adopt `@oliveiraswell/ds` 1.1.0 in gym-coach and binterview (theme first, then components, then delete the local copies)
- [SPEC-047](047-newsletter-batch-emails.md) — daily digest as batch emails with an app-served unsubscribe link
- [SPEC-048](048-ai-forward-deployed-lanes.md) — AI & ML and Forward Deployed lanes
- [SPEC-049](049-shared-eslint-config.md) — shared lint packages for frontend, backend and any TypeScript, published to npm

---

## Working protocol

For **each** spec, in this exact order:

1. **RED** — write the test(s). Run them. Confirm they fail on an assertion for the
   intended behavior.
2. **GREEN** — write the minimum code to pass.
3. **REFACTOR** — clean up if needed. Tests stay green.
4. **STOP.** Report evaluation results. Do not start the next spec without approval.

Do not implement later specs early. Prefer the simplest implementation that satisfies
acceptance criteria.
