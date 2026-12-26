# SPEC-049 — Shared lint packages

One lint standard for every active repo, published to npm from this one: simple, short,
functional code, without known bad practices.

| Package                             | For                          | Contents                                                                     |
| ----------------------------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| `@oliveiraswell/eslint-config`      | any JavaScript or TypeScript | ESLint, typescript-eslint and sonarjs recommended rules, unicorn, functional |
| `@oliveiraswell/eslint-config-next` | frontend                     | the base, `eslint-config-next` and React rules                               |
| `@oliveiraswell/eslint-config-node` | backend and scripts          | the base and `eslint-plugin-n` rules                                         |

- Each package is one `index.mjs` with a flat config as its default export. A consumer
  uses it in `defineConfig`, scoped with `files` and `extends` when needed.
- The packages own the plugins and their versions. A consumer installs only the packages,
  `eslint` and `typescript`.
- Only rules about one repo stay in its `eslint.config.mjs`: layer boundaries, tenancy,
  UI copy, Tailwind and file exemptions.
- Unused names that start with `_` are allowed. Other unused names are errors.
- A repo with old violations keeps the rules on and records them in
  `eslint-suppressions.json`. A new violation fails; a fixed one must be pruned.

## Release

The packages use the pipeline of [SPEC-044](044-ds-release-pipeline.md). `release:check`
asks for one entry per changed package.

npm only accepts a trusted publisher for a package that exists, so each new name needs a
manual start by the npm owner, once. See
[Trusted publishing](https://docs.npmjs.com/trusted-publishers) and
[Staged publishing](https://docs.npmjs.com/staged-publishing).

## Prettier

`@oliveiraswell/eslint-config/prettier` has the shared options: no semicolons, double
quotes, 100 columns, trailing commas. Of the quote and width combinations, this one
changed the fewest lines across the five repos. It is CommonJS because binterview is on
Prettier 2.

A repo points the `prettier` key of its `package.json` to it. A repo with its own options,
such as the Tailwind plugin, spreads it in `prettier.config.mjs`.

## Consumers

This repo, gym-coach, social-media-poster, radar-area and binterview.
