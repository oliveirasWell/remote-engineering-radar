# Design-system visual review with Chromatic

Status: open · Depends on: SPEC-042 (Storybook), SPEC-044 (release pipeline) · Target repo: this one

Adds Chromatic to the `@oliveiraswell/ds` Storybook: a visual and accessibility check on every
PR that touches the package, and a hosted Storybook with a permalink per branch.

## Problem

- A change to `theme.css` or a component class can shift every consumer (radar, radar-area,
  gym-coach, binterview) and the tests do not see it: they assert classes, not pixels.
- The Storybook is only on a laptop. PR #131 publishes it to GitHub Pages, but
  Pages shows no diff between two versions.
- Agents that build UI have no source for the real components, props and stories.

## Decision

**Chromatic**, the hosted service from the Storybook maintainers.

| Option                 | Fit                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| **Chromatic**          | Built for Storybook; per-PR visual diff, accessibility baseline, MCP servers. **Chosen.**     |
| Playwright screenshots | No account, but we would own the baselines, the diff UI and the review flow. Rejected.        |
| Pages only             | Free and already done, but no diffs. Kept as the account-free fallback until Chromatic holds. |

## Behavior

### CI

- New workflow `.github/workflows/chromatic.yml` on `pull_request` (paths `packages/design-system/**`)
  and on `push` to `main`. It uses `chromaui/action`, pinned by commit SHA like the other workflows.
- The job checks out with `fetch-depth: 0` and sets `onlyChanged: true` (TurboSnap), so only
  stories affected by the diff are snapshotted.
- `projectToken` comes from the secret `CHROMATIC_PROJECT_TOKEN`. It is never echoed and never
  committed. A PR from a fork has no access to secrets, so the job is skipped there.
- On pull requests the action runs with `exitZeroOnChanges: true`: a visual change does not fail
  the job. The Chromatic status check does the gating, and Wellington decides whether it is
  required in branch protection.
- On `main`, `autoAcceptChanges: main` accepts the baseline, because a change reached `main`
  only after it was reviewed on its PR.

### Stories

- Light and dark are both snapshotted through `parameters.chromatic.modes`.
- `@storybook/addon-a11y` is added, so Chromatic records axe results per story.
- Stories that need a click (the `Dialog`) get a `play` function that opens them, so the open
  state is snapshotted too.

### Agents

- `@storybook/addon-mcp` is added (Storybook 10.3 or later; the repo is on 11). After a Chromatic
  build of `main`, the published MCP is at `https://main--<appid>.chromatic.com/mcp`.
- The account MCP (`https://mcp.chromatic.com/mcp`) is registered at user scope by each developer
  with `claude mcp add --transport http --scope user chromatic https://mcp.chromatic.com/mcp`.
  It is not committed.

### Pages

Keep the GitHub Pages deployment until two PRs have gone through Chromatic cleanly. Then decide
whether to remove `storybook.yml`. Chromatic's permalink would replace it.

## Manual setup (Wellington only)

1. Create the Chromatic account and a project linked to `oliveirasWell/remote-engineering-radar`.
2. Run `gh secret set CHROMATIC_PROJECT_TOKEN` and paste the project token at the prompt.
3. Decide whether the Chromatic status is a required check.

## Acceptance criteria

1. A PR that changes a story or `theme.css` shows a Chromatic build with the changed snapshots.
2. A PR that changes nothing in the package does not run the job.
3. The first build on `main` publishes the Storybook and sets the baseline.
4. Every component story has a light and a dark snapshot, and axe results are recorded.
5. No token appears in the repository, the workflow logs or the PR.

## Risks

- **Snapshot quota.** Two modes double the snapshots, and the free plan has a monthly limit
  (UNVERIFIED; check chromatic.com/pricing before step 1). TurboSnap keeps the count low.
- **Wrong input names.** `chromaui/action` inputs must be read from its `action.yml` at the pinned
  SHA before the workflow is written. SPEC-044's release workflow failed once on renamed inputs.
- **Font loading.** Inter comes from `@fontsource-variable/inter`, bundled with the Storybook, so
  snapshots do not depend on a network font.

## Test plan

There is no unit test: the first PR build is the check.

- Open a PR that changes `--primary` in `theme.css`; expect snapshots of every story using it.
- Open a PR that edits only a test file; expect no Chromatic job.
