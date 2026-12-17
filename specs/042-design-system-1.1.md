# Spec: `@oliveiraswell/ds` 1.1.0

## Goal

Grow the design system from tokens and `PageTitle` into the shared base for
remote-engineering-radar, radar-area, gym-coach and binterview.

## Constraints

- **Theme:** the existing black/neutral monochrome theme, square corners, light
  and dark. Color only for status (`destructive`, `success`, `warning`).
- **Dependencies:** runtime stays `class-variance-authority`, `clsx` and
  `tailwind-merge`; peers stay `react` and `tailwindcss`. No Radix, no Slot, no
  icon or animation library. A new dependency needs a written reason here.
- **No built-in copy:** every visible or accessible string is a prop, so each
  app localizes it.
- **Every export** ships with a test and a story. Stories cover each variant and
  state, in both themes.

## Sources

gym-coach (`apps/web/components/ui`, `apps/web/app/tokens.css`) is the source of
the components. binterview is a consumer only: its `Button` is stock shadcn and
parts of its UI depend on `antd`.

## Phases (one PR each)

1. **Theme and spacing.** Add `success`, `warning`, `overlay`, `placeholder`, the
   44px touch target, iOS safe areas and the 16px control font size on coarse
   pointers to `theme.css`. Spacing is Tailwind's scale; no custom scale.
   Load Inter in Storybook. Token stories: colors, typography, spacing.
2. **Button.** `default`, `primary`, `destructive`, `link`; sizes `default` and
   `icon`. Export `buttonVariants` for links.
3. **Forms and feedback.** `FormField`, `Label`, `Input`, `Select`, `Textarea`,
   `Hint`, `Alert`, `Toast`.
4. **Overlays and navigation.** `Sheet`, `Dialog` with `useDialog`, `Tabs`.
   Tests cover focus, Escape and keyboard navigation.
5. **Docs and release.** Finish documentation, publish 1.1.0, then adopt in
   radar, radar-area, gym-coach and binterview, one app per PR.

Adopt phases 1 and 2 in radar and gym-coach (with a prerelease) before phase 3.

## Documentation

Each PR documents what it adds. The package README and a Storybook introduction
page cover:

- installation and the CSS setup;
- the theme tokens and how to override them;
- each component's props and accessibility behavior;
- what comes from shadcn: the CSS variable naming convention, the `cn` helper
  (`clsx` + `tailwind-merge`) and variants with `cva`. No shadcn component is
  copied and Radix is not used. Update this list if that changes;
- the dependency list and why each one is there;
- a changelog.

## Out of scope

Charts and series colors, domain screens (diet, workout, interview), hosting
Storybook.

## License

MIT for `packages/design-system`; the rest of the repository stays AGPL-3.0.
