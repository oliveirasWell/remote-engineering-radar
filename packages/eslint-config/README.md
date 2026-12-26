# @oliveiraswell/eslint-config

Shared ESLint flat config for JavaScript and TypeScript. It asks for simple, short,
functional code.

```sh
pnpm add -D @oliveiraswell/eslint-config eslint typescript
```

```js
// eslint.config.mjs
import baseConfig from "@oliveiraswell/eslint-config"
import { defineConfig } from "eslint/config"

const eslintConfig = defineConfig([baseConfig])

export default eslintConfig
```

For React and Next.js use `@oliveiraswell/eslint-config-next`; for server code and
scripts, `@oliveiraswell/eslint-config-node`. Both include this config.

| Goal            | Main rules                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Less code       | no useless returns, renames, spreads, fragments or `else`; object shorthand; immediate return                                |
| Simpler code    | limits on complexity, depth, callbacks and statements; no nested ternaries; braces always                                    |
| Functional code | no `let`, no parameter mutation, arrow functions, array methods instead of data loops                                        |
| Bad practices   | ESLint, typescript-eslint and sonarjs recommended rules; strict equality; unused names are errors unless they start with `_` |

`for...of` is allowed when it awaits. Test files may use `let`, loops and literals.

`BANNED_CONTROL_FLOW` and `NO_DATA_LOOPS` are exported because `no-restricted-syntax`
replaces its options: spread them when you add your own selectors.

Existing violations in a repo that adopts these rules go into a baseline, so every
rule stays on for new code:

```sh
pnpm eslint --suppress-all .      # once, creates eslint-suppressions.json
pnpm eslint --prune-suppressions . # after fixing some of them
```

## Prettier

The package also exports Prettier options: no semicolons, double quotes, 100 columns,
trailing commas. Point `package.json` to them:

```json
{ "prettier": "@oliveiraswell/eslint-config/prettier" }
```

Or spread them in `prettier.config.mjs` to add options:

```js
import sharedConfig from "@oliveiraswell/eslint-config/prettier"

const config = { ...sharedConfig, plugins: ["prettier-plugin-tailwindcss"] }

export default config
```

## Peer warning

`eslint-plugin-unicorn` declares ESLint 10 as its peer; it runs on ESLint 9.39.5,
which the React plugins still need, so the install prints a peer warning.

## License

MIT. The rest of the repository it lives in is AGPL-3.0. See
[LICENSE](./LICENSE).
