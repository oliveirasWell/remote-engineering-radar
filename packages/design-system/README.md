# @oliveiraswell/ds

Design tokens and primitives shared by Remote Engineering Radar applications.

```css
@import 'tailwindcss';
@import '@oliveiraswell/ds/theme.css';
@source '../node_modules/@oliveiraswell/ds';
```

```tsx
import { cn, PageTitle } from '@oliveiraswell/ds';
```

The theme reads `--font-inter` for `font-sans`; load Inter with `next/font` under that variable.

## Storybook

```sh
pnpm --filter @oliveiraswell/ds storybook
```

## License

MIT, unlike the rest of this repository. See [LICENSE](./LICENSE).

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
Tailwind scale. Override any token in your CSS after the import; set
`data-theme="light"` or `"dark"` on `<html>` to force a theme.
