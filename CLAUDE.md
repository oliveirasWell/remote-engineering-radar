@AGENTS.md

# Remote Engineering Radar

Public radar for remote software engineering jobs. Next.js App Router, React, TypeScript, and Tailwind CSS on Vercel; Prisma and PostgreSQL (Supabase); a GraphQL Yoga API; Vitest. GitHub Actions ingests, deduplicates, and scores jobs. `app/` holds routes, `components/` UI, `lib/` domain code and source adapters, `scripts/` CLIs, `packages/design-system` the published `@oliveiraswell/ds`, `packages/eslint-config*` the published lint configs, and `specs/` requirements and decisions.

## Checks

Use Node 24 (`.nvmrc`) and pnpm 11.22.0. Run the narrowest check first.

```bash
pnpm vitest run <file>  # one test file
pnpm format:check       # Prettier, including Markdown; `pnpm format` fixes
pnpm lint               # ESLint, zero warnings
pnpm typecheck
pnpm test               # full suite, no Docker
pnpm check              # format, lint, types, tests, Prisma schema
pnpm quality            # check + build, dead code, circular imports, boundaries
pnpm db:smoke           # migrations in a disposable container; needs Docker
```

CI runs `release:check` (PRs only), `db:deploy` on a throwaway database, `quality`, `db:smoke`, and `pnpm audit --prod`.

## Guardrails

- Never touch the production database or its environment variables. Merging to `main` runs `.github/workflows/ingest.yml`, which applies migrations to production and then ingests.
- `pnpm db:dev`, `db:deploy`, and `ingest` read `.env.local`; keep it pointed at the local database. Create migrations with `pnpm db:dev`. `pnpm db:reset` deletes local data.
- Vercel deploys in parallel with the migration, so keep migrations backward compatible.
- Published `packages/*` changes need `pnpm changeset`; internal ones use the `no-release` label.
- Never commit secrets or machine-local files (`.env*` except `.env.example`, `.claude/settings.local.json`, `.serena/`). Never expose server secrets through `NEXT_PUBLIC_*`.

## Git and pull requests

- Work on a branch and open a PR. Never push to `main`. Use conventional commit messages.
- Before pushing, run `pnpm format:check` and `pnpm lint`. After pushing, watch CI with `gh pr checks --watch` and fix failures.
- Resolve conflicts by merging the base branch into the PR branch; in a stack, go one branch at a time from the bottom up. Never rebase or force-push.

## Code

- Write code, tests, comments, commits, and docs in English.
- Use const arrow functions and named exports. If a framework requires a default export, define a named const and export it only as default.
- Destructure consumed props. Prefix a parameter with `_` only when it is intentionally unused.
- Keep pages focused on composition; move state and query orchestration that form one workflow into a dedicated hook.
- Prefer one primary export per file. Add an `index.ts` barrel only for multiple public symbols; leaf modules import siblings directly, never their own barrel.
- Give directly tested components, hooks, and utilities a folder with the implementation and its test. Route and library tests stay in their layer.
- Group a module's static values in `constants.ts`, with any derived types. Type-only files are named `types.ts`. Do not prefix files or folders with underscores.
- Name repeated API paths, messages, normalization rules, cache durations, and timeouts as constants; time constants include the unit (`_MS`, `_SECONDS`).
- Put duplicated UI copy in a `constants.ts` beside the component, shared with its test; single-use strings may stay inline. No `.copy` or `.text` files.
- Prefer lookup tables and array operations to repetitive conditionals. Keep global CSS to reset and document-level styles; delete unused styles.
- Interaction rules (minimum search length, debounce) belong to the client workflow. Routes normalize input and delegate, repeating a guard only for security, data integrity, or an external contract.
- Store temperatures in Celsius and fetch `units=metric`. Units are presentation-only: a client toggle defaults to Fahrenheit and converts at render with `Intl.NumberFormat`.
- Pin exact dependency versions (no `^` or `~`). Keep one runtime-version source of truth, consumed by CI.

## Tests

- Behavior changes follow RED-GREEN-REFACTOR: RED fails on the intended assertion, GREEN is the minimum implementation. Other changes pass before and after. Report both runs with real counts.
- Assert observable behavior, boundaries, and external contracts, not library configuration or trivial forwarding. At routes, assert the status and exact public shape, not generic secret scans.
- Domain and API literals come from fixtures, factories, contracts, or constants. Roles, HTML attributes, globals, selectors, import paths, and titles may be inline.
- Mocks replace dependencies, `factories/` hold `create*`, `builders/` hold deterministic `build*`, fixtures are self-contained static data, and render helpers mount UI. Reuse them.
- Component tests that need browser APIs use `// @vitest-environment jsdom`; routes, schemas, and adapters stay on Node.
