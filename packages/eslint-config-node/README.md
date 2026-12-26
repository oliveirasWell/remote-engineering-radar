# @oliveiraswell/eslint-config-node

Shared ESLint flat config for Node.js server code and scripts:
[`@oliveiraswell/eslint-config`](https://www.npmjs.com/package/@oliveiraswell/eslint-config)
plus Node.js rules.

```sh
pnpm add -D @oliveiraswell/eslint-config-node eslint typescript
```

```js
// eslint.config.mjs
import nextConfig from "@oliveiraswell/eslint-config-next"
import nodeConfig from "@oliveiraswell/eslint-config-node"
import { defineConfig } from "eslint/config"

const eslintConfig = defineConfig([
  nextConfig,
  { files: ["{lib,scripts}/**/*.{ts,mjs}"], extends: [nodeConfig] },
])

export default eslintConfig
```

It adds: no deprecated Node.js APIs, promise versions of `fs` and `dns`, handled
callback errors, no path concatenation, and rethrown errors that keep their `cause`.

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
