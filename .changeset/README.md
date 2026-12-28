# Change entries

A pull request that changes published files of a package needs one entry naming that
package. Published files are:

- `@oliveiraswell/ds`: `src/**` without stories and tests, and `theme.css`;
- `@oliveiraswell/eslint-config`, `-next` and `-node`: `index.mjs`, and `prettier.cjs` in the first;
- all of them: `exports`, `dependencies` and `peerDependencies` in `package.json`.

Run `pnpm changeset`, choose the bump and write the release note as one to three sentences ending with a
period. A `major` entry also needs a paragraph starting with `Migration:`.

An internal change with no effect on consumers uses the `no-release` label instead.
