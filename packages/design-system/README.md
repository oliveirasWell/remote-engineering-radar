# @oliveiraswell/ds

A black-and-white, square-cornered design system with light and dark themes, for
React 19 and Tailwind CSS 4.

## Installation

```sh
pnpm add @oliveiraswell/ds
```

```css
@import 'tailwindcss';
@import '@oliveiraswell/ds/theme.css';
@source '../node_modules/@oliveiraswell/ds';
```

The theme reads `--font-inter` for `font-sans`; load Inter under that variable,
for example with `next/font`.

```tsx
import { Button, FormField, Input, Label } from '@oliveiraswell/ds';
```

No component ships visible or accessible text: pass every string, so each app
can localize it.

## Theme

| Token                                                                 | Use                                  |
| --------------------------------------------------------------------- | ------------------------------------ |
| `background`, `foreground`                                            | Page surface and text                |
| `card`, `primary`, `secondary`, `muted`, `accent` (and `-foreground`) | Surfaces and their text              |
| `border`, `input`, `ring`                                             | Lines and focus                      |
| `destructive`, `success`, `warning`                                   | Status, the only colors in the theme |
| `overlay`, `placeholder`                                              | Backdrops and input hints            |

Also provided: `min-h-touch` (44px), `text-control` (16px on touch screens, so
iOS does not zoom), `max-h-sheet-height` and `safe-area-pad`. Spacing is the
Tailwind scale.

Override any token in your CSS after the import. The theme follows the system
preference; set `data-theme="light"` or `"dark"` on `<html>` to force one.

## Components

Every component forwards native props (including `ref`) and accepts `className`,
which wins over the default classes.

| Component                                                 | Own props                                                                           | Accessibility                                                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `PageTitle`                                               | `as` (`h1`, `h2`), `shadow`                                                         | Real heading element                                                                                                     |
| `Button`                                                  | `variant` (`default`, `primary`, `destructive`, `link`), `size` (`default`, `icon`) | 44px target and focus outline; give icon buttons an `aria-label`; `link` has no minimum size                             |
| `buttonVariants`                                          | `variant`, `size`, `className`                                                      | Button styles for an `<a>`                                                                                               |
| `FormField`, `Label`, `Input`, `Select`, `Textarea`       | none                                                                                | Connect `Label htmlFor` to the control `id`                                                                              |
| `Hint`, `Alert`                                           | none                                                                                | `Alert` is `role="alert"`                                                                                                |
| `Toast`                                                   | `tone` (`default`, `destructive`)                                                   | `status`, or `alert` when destructive. The app controls when it appears                                                  |
| `SheetBackdrop`, `SheetPanel`, `SheetHeader`, `SheetBody` | none                                                                                | Layout only; use `Dialog` for a modal                                                                                    |
| `Dialog`                                                  | `onClose`                                                                           | Requires `aria-label` or `aria-labelledby`. Traps focus, closes on Escape or backdrop click, returns focus to the opener |
| `TabList`, `Tab`                                          | `Tab` requires `aria-selected`                                                      | Arrow, Home and End keys; only the selected tab is in the tab order                                                      |
| `cn`                                                      |                                                                                     | Merges class names                                                                                                       |

## What comes from shadcn

Conventions only:

- the CSS variable names (`--background`, `--primary`, `--muted-foreground`...);
- the `cn` helper, `clsx` plus `tailwind-merge`;
- variants declared with `cva`.

No shadcn component is copied and Radix is not used.

## Dependencies

| Package                        | Why                                      |
| ------------------------------ | ---------------------------------------- |
| `class-variance-authority`     | Typed component variants                 |
| `clsx`                         | Conditional class names                  |
| `tailwind-merge`               | Lets a caller's class override a default |
| `react`, `tailwindcss` (peers) | Provided by your app                     |

## Storybook

Browse every component at https://oliveiraswell.github.io/remote-engineering-radar/.

To run it locally:

```sh
pnpm --filter @oliveiraswell/ds storybook
```

## License

MIT. The rest of the repository it lives in is AGPL-3.0. See
[LICENSE](./LICENSE).
