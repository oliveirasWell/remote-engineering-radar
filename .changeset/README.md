# Change entries

A pull request that changes published `@oliveiraswell/ds` files (`src/**` without
stories and tests, `theme.css`, or the `exports`, `dependencies` and
`peerDependencies` of its `package.json`) needs one entry. Run `pnpm changeset`,
choose the bump and write the release note as one to three sentences ending with a
period. A `major` entry also needs a paragraph starting with `Migration:`.

An internal change with no effect on consumers uses the `no-release` label instead.
