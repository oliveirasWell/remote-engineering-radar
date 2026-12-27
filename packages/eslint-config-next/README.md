# @oliveiraswell/eslint-config-next

Shared ESLint flat config for React and Next.js:
[`@oliveiraswell/eslint-config`](https://www.npmjs.com/package/@oliveiraswell/eslint-config)
plus `eslint-config-next/core-web-vitals` and React rules.

```sh
pnpm add -D @oliveiraswell/eslint-config-next eslint typescript
```

```js
// eslint.config.mjs
import nextConfig from "@oliveiraswell/eslint-config-next"
import { defineConfig } from "eslint/config"

const eslintConfig = defineConfig([nextConfig])

export default eslintConfig
```

In a monorepo, scope it: `{ files: ['apps/web/**'], extends: [nextConfig] }`.

It adds: components declared at module scope, destructured props, self-closing tags, no
useless fragments, imports first, and the React Compiler rule `void-use-memo`.

Do not also load `eslint-config-next/typescript`: ESLint rejects a second copy of the
`@typescript-eslint` plugin, and the base config already has those rules.

Existing violations in a repo that adopts these rules go into a baseline, so every
rule stays on for new code:

```sh
pnpm eslint --suppress-all .      # once, creates eslint-suppressions.json
pnpm eslint --prune-suppressions . # after fixing some of them
```

`eslint-plugin-unicorn` declares ESLint 10 as its peer; it runs on ESLint 9.39.5,
which the React plugins still need, so the install prints a peer warning.

## License

MIT. The rest of the repository it lives in is AGPL-3.0. See
[LICENSE](./LICENSE).
