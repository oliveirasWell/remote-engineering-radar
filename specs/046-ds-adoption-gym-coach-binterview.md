# Adopt `@oliveiraswell/ds` in gym-coach and binterview

Status: open · Depends on: SPEC-042 and SPEC-044 (`@oliveiraswell/ds@1.1.0` is on npm) ·
Target repos: `gym-coach` (`apps/web`) and `binterview` (`apps/web`)

radar and radar-area already use the package (`radar-area` PRs #11 and #12). This spec does the
same for the two remaining apps, one PR series per app, so the design system stops living in
three copies.

## Current state

|                | gym-coach                                                                                                                                                                                             | binterview                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack          | Next 16.5.1, React 19.3.0, Tailwind 4.3.3, pnpm + Turbo                                                                                                                                               | Next 16.4.6, React 19.3.1, Tailwind 4.3.5, `antd` 5 in 10 files                                                                                                                                           |
| Tokens         | `app/tokens.css` repeats the ds neutral palette, plus `success`, `warning`, `overlay`, `placeholder`, chart and layout tokens, and resets `--color-*: initial`                                        | `styles/globals.css` repeats the ds neutral palette with `--radius: 0rem`                                                                                                                                 |
| Dark mode      | `prefers-color-scheme` plus `data-theme`                                                                                                                                                              | a `.dark` class toggled by `hooks/useThemeMode.tsx`, bridged to `antd` by `ThemeBridge`                                                                                                                   |
| Own components | `components/ui/{button,dialog,document,feedback,form,icon,sheet,shell,summary,tabs,toast}`, 334 lines, imported by relative path (`./ui/button` in 23 files); one test, `test/ui-primitives.test.tsx` | shadcn `components/ui/{button,scroll-area,sheet,textarea}`, all four used by two files only (`components/chat/ChatPanel.tsx` and `components/shared/ChatTrigger.tsx`); Radix Dialog, Scroll Area and Slot |
| `cn`           | `lib/cn`                                                                                                                                                                                              | `lib/utils`                                                                                                                                                                                               |

The gym-coach components are the source of the ds ones (SPEC-042), so most of that migration
is deleting copies. The binterview ones are stock shadcn and barely used.

## Decision

Adopt in place and in small steps: install the package, import the theme, then swap component
by component with each app's own tests as the safety net, and delete the local copy last.
Charts, `antd` and screens stay where they are.

## gym-coach

### PR 1: dependency and theme

- Add `"@oliveiraswell/ds": "1.1.0"` to `apps/web/package.json`, pinned, and the exact version
  to `minimumReleaseAgeExclude` while the release is newer than the policy.
- In `app/tokens.css`, replace the repeated palette (`background` to `ring`, `success`,
  `warning`, `overlay`, `placeholder`, `control-font-size`, light and dark) with
  `@import '@oliveiraswell/ds/theme.css'` and `@source` for the package. Keep what is gym-only:
  chart tokens, `bar-background`, `menu-shadow`, `content-inline`, the safe-area spacing,
  `text-caption` and the other custom sizes and utilities.
- **Open question: the `--color-*: initial` reset.** It removes the Tailwind palette, and it
  would also remove the ds colors if it ran after the import. Drop the reset, which only makes
  the default palette available again, or keep it ahead of the ds theme. Check that the build
  and the existing visual behavior do not change before choosing (UNVERIFIED).
- Acceptance: the app builds and its test suite passes with no component change.

### PR 2: components and cleanup

Map the local components to the package, then delete the local copy of each:

| Local                                                                                       | ds                                                                                                                                         |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button` variant `base`                                                                     | `Button` variant `default`                                                                                                                 |
| `Button` variants `primary`, `link`, `destructive`                                          | the same names                                                                                                                             |
| `Button` variant `icon`                                                                     | `Button` with `size="icon"`, plus the destructive color through `className`; if two or more screens need it, add a variant to the ds first |
| `ButtonLink`                                                                                | `<a className={buttonVariants({ variant })}>`                                                                                              |
| `Form`, `FormField`, `FieldLabel`, `FormInput`, `FormSelect`, `FormTextarea`, `FormActions` | `FormField`, `Label`, `Input`, `Select`, `Textarea`; `Form` and `FormActions` stay local, they are layout only                             |
| `Hint`, `Alert`, `Toast`                                                                    | the same names; `Toast` gets `tone="destructive"` where it was red                                                                         |
| `Sheet*`, `Dialog`, `useDialog`                                                             | the same names                                                                                                                             |
| `Tabs`                                                                                      | `TabList`, `Tab` (now with arrow-key navigation)                                                                                           |
| `document`, `shell`, `summary`, `icon`                                                      | stay local; they are app-specific until a second app needs them                                                                            |

- Rewrite the imports (relative `./ui/...` becomes `@oliveiraswell/ds`), run `knip` to catch
  leftovers, and move the `ui-primitives` assertions that only covered a deleted copy to the
  ds, where its tests already exist.
- The ds ships no text. Any label the local components hardcoded goes through the app's i18n
  catalog, in `en` and `pt-BR`, with no Portuguese outside the catalog.
- Acceptance: no file under `components/ui` duplicates a ds export; the app's gates pass.

## binterview

### PR 1: dependency, theme and dark mode

- Add the package, pinned, and import `theme.css` in `styles/globals.css` in place of the
  repeated palette. Keep `@custom-variant dark (&:is(.dark *))` and the app-only rules.
- **The dark mode must also set `data-theme`.** The ds follows the system preference unless
  `data-theme` says otherwise, so with an OS in dark mode and the user choosing light, the page
  would turn dark. `useThemeMode` sets `document.documentElement.dataset.theme` next to the
  `.dark` class, and `ThemeBridge` keeps feeding `antd`.
- Acceptance: light, dark and system modes each look the same as before, in the browser, with
  the OS in both modes.

### PR 2: components

- `ui/button` becomes the ds `Button`. `asChild` is not in the ds, and its only use is
  `SheetTrigger asChild` in `ChatTrigger.tsx`, which goes away with the sheet below.
- `ui/textarea` becomes the ds `Textarea`.
- `ui/sheet` is a Radix Dialog with a trigger and a close part. The ds `Dialog` has neither: it
  is controlled, so `ChatTrigger` owns the open state, renders a `Button` as the trigger and
  mounts `Dialog` with `SheetHeader` and `SheetBody` while it is open, and `ChatPanel` closes it
  through `onClose`. This also removes `@radix-ui/react-dialog` and `@radix-ui/react-slot`. The
  ds `Dialog` is a centered modal on desktop and full screen on mobile, not a side sheet, so
  confirm the layout with Wellington before this step (UNVERIFIED).
- `ui/scroll-area` has no ds equivalent. Replace its two uses with native `overflow-y-auto`
  and remove `@radix-ui/react-scroll-area`; if that is not enough, keep it local.
- Drop `class-variance-authority`, `clsx` and `tailwind-merge` from the app if nothing else
  imports them, and use the ds `cn`.
- Acceptance: the button, textarea and sheet files under `components/ui` are gone, the Radix dependencies are gone
  where unused, and the coverage and type checks pass.

## Rules for both apps

- Work in a new worktree from `main`: gym-coach has untracked `apps/api`, and binterview is
  on a feature branch. Do not touch either.
- Dependencies are exact. A lockfile change ships with the dependency change.
- A behavior change gets a RED test first. A pure swap runs the existing tests before and
  after and reports both counts.
- Each app's own gates decide: `typecheck`, `test`, `lint` and `build`.
- `pnpm audit --prod` must pass; both repositories can fail it on `vite` or `semver` before the
  change, which then needs its own override PR first (as in radar-area PR #11).

## Acceptance criteria

1. Both apps depend on `@oliveiraswell/ds@1.1.0` and import its `theme.css`.
2. gym-coach has no local `Button`, form control, `Hint`, `Alert`, `Toast`, sheet, dialog or
   tabs component.
3. binterview has no `components/ui` copy of the shadcn button, textarea or sheet.
4. Light, dark and system modes render as before in both apps.
5. No visible text moved out of the apps' i18n catalogs into the package.

## Risks

- **Tailwind scanning.** The app must `@source` the package or the ds classes are not
  generated, and the components render unstyled. Check it in the first build.
- **Dark mode drift in binterview** (above). The most likely regression.
- **The ds `Button` has a 44px minimum.** Dense screens in gym-coach or binterview may grow;
  a `className` override fixes a single case.
- **Release age policy.** A fresh ds version can be blocked by `minimumReleaseAge`; add the
  version to the exclusion list, as radar-area does.
