# Design-system release pipeline

Status: open · Depends on: step zero below (merge the DS stack #120–#125, SPEC-042) · Target repo:
this one (remote-engineering-radar)

Automates the release of `@oliveiraswell/ds` (`packages/design-system`, SPEC-029,
SPEC-042). Every PR that changes the package carries a change entry, CI lints it, and a
merge to `main` versions, writes the changelog and publishes to npm. No one runs
`npm publish` by hand.

## Problem

- SPEC-029 publishes by hand (`cd packages/design-system && npm publish`) and leaves "a
  tagged publish workflow (with npm provenance)" as follow-up work.
- On npm (checked 14 Dec 2026 with `npm view @oliveiraswell/ds versions`), the
  package is published with `0.0.0-stage` and `0.1.0`. PR #125 (SPEC-042, branch
  `feat/ds-5-release`) bumps the package to `1.1.0` and writes `CHANGELOG.md` by
  hand; `1.1.0` is not on npm yet. Nothing checks that the version, the changelog
  and the contents agree.
- The root app depends on `"@oliveiraswell/ds": "workspace:0.1.0"`, so a version bump
  also has to update that range and the lockfile.
- gym-coach and social-media-poster consume the package from npm with exact pins. A
  forgotten publish blocks them.

## Decision: Changesets

| Tool                                                    | How the version is chosen                                                        | Fit here                                                                                                                                                                                                                                   |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Changesets** (`@changesets/cli`, `changesets/action`) | A `.changeset/*.md` file per PR names the package, the bump and the release note | pnpm-workspace native; ignores the private root app; the change entry is a file CI can lint; a "Version Packages" PR shows the bump and changelog before anything is published. **Chosen.**                                                |
| release-please                                          | Conventional-commit messages on `main`                                           | Works for monorepos with a manifest, but release notes come from squash-commit titles. The radar's titles are not conventional-commit-strict (`Harden ingest quality, … (#115)`), and nothing per-PR can be linted before merge. Rejected. |
| semantic-release                                        | Conventional commits, publish on every merge                                     | Single-package by design; monorepo needs community plugins; no review step before publishing. Rejected.                                                                                                                                    |

The trade-off: authors write one small file per DS change. That file is the "change
entry" Wellington asked to lint, so it is the point rather than the cost.

## Behavior

### Change entries (every PR)

- `pnpm changeset` writes `.changeset/<random-name>.md`:

  ```md
  ---
  '@oliveiraswell/ds': minor
  ---

  Add `Combobox` with keyboard navigation and an `aria-activedescendant` list.
  ```

- `.changeset/config.json`:
  - `"baseBranch": "main"`, `"access": "public"`, `"changelog": "@changesets/cli/changelog"`;
  - `"updateInternalDependencies": "patch"` (rewrites the root `workspace:` range);
  - `"privatePackages": { "version": false, "tag": false }`, so the private root app
    `remote-engineering-radar` is never versioned or tagged.
- A PR that changes no published file of the package needs no entry. Published files
  are `src/**`, `theme.css`, `package.json` `exports`/`dependencies`/`peerDependencies`
  (SPEC-029 `files`). Stories, tests and `.storybook/**` don't count.

### Lint: "is the change entry and the release note right?"

ESLint lints the files that exist. A small script checks that the entry is present.

1. **ESLint on `.changeset/*.md` and `packages/design-system/CHANGELOG.md`**, through
   `@eslint/markdown` (the official ESLint Markdown language, flat config,
   `frontmatter: 'yaml'`) plus one local rule `ds-release/changeset-entry` in
   `eslint/rules/changeset-entry.mjs`:
   - the frontmatter names only known workspace packages (`@oliveiraswell/ds` today)
     with `patch`, `minor` or `major`;
   - the summary has 1–3 sentences, starts with a capital verb, ends with a period,
     and is ≥ 20 characters. That bans "fix", "wip" and "update";
   - a `major` entry must contain a `Migration:` paragraph;
   - `README.md` inside `.changeset/` is exempt.
   - On `CHANGELOG.md`, `@eslint/markdown` core rules apply (`no-empty-links`,
     `heading-increment`, `no-duplicate-headings` scoped per version). The local rule
     also checks that version headings are descending semver and that the top one
     equals `package.json` `version`.
2. **Presence check** (`pnpm release:check`, `scripts/check-changeset.ts`) in CI on
   `pull_request`:
   - it diffs against `origin/main`; if a published DS file changed and no new
     `.changeset/*.md` names `@oliveiraswell/ds`, it fails with the exact
     `pnpm changeset` command;
   - the label `no-release` skips it for internal refactors (for example, renaming a
     test helper under `src/`);
   - it does not gate on `changeset status --since`, which flags any file in the
     package (stories, tests) and would contradict the published-files rule. If
     Changesets' `changedFilePatterns` config (UNVERIFIED) covers the filter,
     use it and keep only the label skip in the script.
   - The CI checkout for this job needs `fetch-depth: 0`.
3. The hand-edited `CHANGELOG.md` from PR #125 stays. Changesets prepends new versions
   above it.

### Versioning and publishing (merge to `main`)

New workflow `.github/workflows/release.yml`, `on: push: branches: [main]`, with
`concurrency: release` and actions pinned by SHA (the same as `ci.yml`). It runs
`changesets/action` with:

- `version: pnpm release:version` (`changeset version && pnpm install --lockfile-only`).
  When entries are pending, it opens or updates one **"Version Packages" PR** that
  bumps `packages/design-system/package.json`, prepends the entries to
  `CHANGELOG.md`, rewrites the root `workspace:` range, refreshes `pnpm-lock.yaml` and
  deletes the consumed entries.
- `publish: pnpm release:publish` (`pnpm --filter @oliveiraswell/ds build && changeset publish`).
  When no entries are pending and the package version is not on npm (that is, the
  Version PR just merged), it publishes, creates the tag `@oliveiraswell/ds@x.y.z`
  and a GitHub Release with the changelog section.

Rejected: committing the bump straight to `main` from CI. It needs a token that
bypasses branch protection, and it hides the bump from review. The Version PR is the
"creates, updates and commits the new version" step, with review.

The bump comes from the entries: the highest bump among pending entries wins (`major`

> `minor` > `patch`). Prereleases for consumer testing (SPEC-042's prerelease before
> phase 3) use `changeset pre enter next` / `pre exit` and publish under the `next`
> dist-tag.

### Registry and credentials

- **Registry: npm public**, unchanged. `publishConfig.access` is `public`, and `0.1.0`
  is already on npmjs.com. Public packages are free on npm. Rejected: GitHub Packages.
  Its npm registry needs an auth token even to install public packages, which would
  add a secret to every consumer and to Vercel builds.
- **npm auth: Trusted Publishing (OIDC)**. `release.yml` gets
  `permissions: id-token: write, contents: write, pull-requests: write`, and there is
  no long-lived npm token. Provenance is attached automatically. It needs npm CLI ≥
  11.5.1 and the trusted publisher set on npmjs.com for this repo + `release.yml`
  (UNVERIFIED; docs.npmjs.com/trusted-publishers). **Decided (Wellington, 14 Dec
  2026): Trusted Publishing only.** No `NPM_TOKEN` is created or used.
- **GitHub token:** `GITHUB_TOKEN` opens the Version PR. PRs opened by `GITHUB_TOKEN`
  do **not** trigger `ci.yml`, so the Version PR shows no checks. Options:
  1. Accept it; the Version PR changes only versions and the changelog, and `release.yml`
     builds before publishing. **Default.**
  2. A fine-grained PAT or a GitHub App token in secret **`RELEASE_PR_TOKEN`**
     (contents + pull-requests write on this repo) so CI runs on the Version PR.
     Wellington decides; still open.
- No paid service: npm public packages, GitHub Actions on a public repo and
  Changesets are free.

### Scripts and files added

- Root `package.json`: `changeset`, `release:check`, `release:version`,
  `release:publish`. Dev dependencies pinned exactly: `@changesets/cli` and
  `@eslint/markdown`.
- `.changeset/config.json` and `.changeset/README.md` (one paragraph: how to add an
  entry).
- `.github/workflows/release.yml`; `ci.yml` gets the `release:check` step on
  `pull_request` only.
- `eslint.config.mjs` adds the Markdown block for `.changeset/*.md` and the DS
  `CHANGELOG.md`; no other Markdown is linted.
- `AGENTS.md` adds one line: "A change to `packages/design-system` published files
  needs a `pnpm changeset` entry."

## Step zero: land the existing DS work first

Before this pipeline is implemented, the existing design-system work is merged into
`main`. It is a stack of open PRs, each based on the previous one:

| PR   | Branch                                                                 | Base                           |
| ---- | ---------------------------------------------------------------------- | ------------------------------ |
| #120 | `feat/design-system-storybook` (Storybook, MIT license, SPEC-042 spec) | `main`                         |
| #121 | `feat/ds-1-theme`                                                      | `feat/design-system-storybook` |
| #122 | `feat/ds-2-button`                                                     | `feat/ds-1-theme`              |
| #123 | `feat/ds-3-forms`                                                      | `feat/ds-2-button`             |
| #124 | `feat/ds-4-overlays`                                                   | `feat/ds-3-forms`              |
| #125 | `feat/ds-5-release` (DS 1.1.0)                                         | `feat/ds-4-overlays`           |

- The baseline for this spec is `feat/ds-5-release` (PR #125).
- Merge bottom-up: merge each base branch into the next, resolving conflicts at each
  step. Never rebase the stack.
- Wellington merges it himself or gives his OK first. Agents do not merge it.
- **License: MIT.** `packages/design-system/LICENSE` is the MIT license
  ("Copyright (c) 2026 Wellington Oliveira") and `package.json` has
  `"license": "MIT"` on `feat/ds-5-release`. The root `LICENSE` of the radar repo is
  AGPL-3.0 and does not apply to the package. If the published tarball should carry
  the license file, add `LICENSE` to `files` in `packages/design-system/package.json`
  (today: `dist`, `theme.css`, `CHANGELOG.md`); that is implementation work.
- After the stack lands, if `1.1.0` is still unpublished when this spec is
  implemented, the first `release.yml` run publishes it: `changeset publish`
  publishes any workspace package whose version is missing on npm. Changes after
  that need entries.
- This spec's branch (`docs/ds-release-pipeline-spec`) is based on `main` before the
  stack; rebase-free update: merge `main` into it after step zero if it conflicts.

## Reuse

- **gym-coach and social-media-poster** consume the published package and need
  nothing from this spec except exact pins and Dependabot (they already have the
  pins).
- **A second package** (the shared `@oliveiraswell/eslint-config` evaluated in
  social-media-poster `specs/013-shared-eslint-automation.md`, which exists to plan
  exactly this reuse) would live in `packages/` and get releases from the same
  workflow and lint rule with no change.

## Acceptance criteria

1. A PR that changes `packages/design-system/src/**` without a DS entry fails
   `release:check` with the `pnpm changeset` hint. With the `no-release` label it
   passes.
2. A PR that only changes stories, tests or files outside the package passes without an
   entry.
3. ESLint fails on an entry with an unknown package, an unknown bump, a summary
   "fix", or a `major` without `Migration:`. A valid entry passes.
4. ESLint fails when the top `CHANGELOG.md` heading differs from `package.json`
   `version`.
5. After merging a PR with a `minor` entry, `main` gets an open "Version Packages" PR
   with the bumped version, a new changelog section, an updated root `workspace:`
   range and lockfile, and no remaining entry.
6. Merging the Version PR publishes the version to npm with provenance, tags
   `@oliveiraswell/ds@<version>` and creates a GitHub Release. Re-running the
   workflow publishes nothing.
7. The root app is never versioned, tagged or published.
8. No secret value is in the repo; workflows reference secrets by name only, and
   publishing uses OIDC with no `NPM_TOKEN`.
9. The DS stack (#120–#125) is merged into `main` before this spec is implemented,
   and the package keeps `"license": "MIT"`.

## Test plan (RED → GREEN)

- RED: `eslint/rules/changeset-entry.test.mjs` with ESLint's `RuleTester` (valid and
  invalid entry fixtures; changelog heading vs version). Fails before the rule exists.
- RED: `scripts/check-changeset.test.ts` covers the pure decision
  `needsEntry(changedFiles, entries, labels)`: src change without entry → fail, story
  only → pass, label → pass, entry for another package → fail.
- GREEN: the rule, the script and the config.
- Workflow check without publishing: on a branch, `pnpm release:version` writes the
  expected bump locally (assert the diff in the PR description), and
  `npm publish --dry-run` from `packages/design-system` shows provenance-ready
  contents. The first real publish is the acceptance run for criteria 5–6.

## Risks

- **Trusted Publishing setup is manual** on npmjs.com (Wellington). Until it is set,
  publish fails closed. Nothing is published with the wrong identity.
- The Version PR without CI checks (option 1) could merge with a broken lockfile.
  `release.yml` runs `pnpm install --frozen-lockfile` and the build before
  `changeset publish`, so a broken PR fails before npm.
- A wrong `major` is permanent on npm (unpublish is limited to 72 h, UNVERIFIED;
  docs.npmjs.com/policies/unpublish). The Version PR is the review gate.
- The lint rule's prose checks (capital verb, period) are heuristics. Keep them
  minimal and loosen them rather than adding exceptions.
- Changesets must rewrite the root's `workspace:1.1.0` range when bumping. The
  acceptance run asserts the diff; if Changesets does not rewrite a `workspace:` exact
  range as expected, add a small post-version script to update the root dependency and
  lockfile instead of loosening the exact pin.
- The hand-written `CHANGELOG.md` from PR #125 stays as the 1.1.0 entry; Changesets
  prepends newer versions above it. The changelog lint checks that the top heading
  equals `package.json` `version`, so a mismatch fails CI instead of publishing a
  mislabeled release.

## Manual setup (Wellington only)

- Step zero first (see above): merge the DS stack #120–#125 into `main`.
- On npmjs.com, set Trusted Publishing for `@oliveiraswell/ds`: package page →
  Settings → Trusted Publisher → GitHub Actions; organization/user `oliveirasWell`,
  repository `remote-engineering-radar`, workflow filename `release.yml`, environment
  blank unless the workflow uses one (UNVERIFIED UI path;
  docs.npmjs.com/trusted-publishers). No `NPM_TOKEN` is used.
- In this GitHub repo, enable "Allow GitHub Actions to create and approve pull
  requests" so `GITHUB_TOKEN` can open the Version Packages PR. Optional: add a
  fine-grained PAT as `RELEASE_PR_TOKEN` (contents + pull-requests write) if CI should
  run on Version PRs.
- No other secret is needed. Nothing paid is required.
