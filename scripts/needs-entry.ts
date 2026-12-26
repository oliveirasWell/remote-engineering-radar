const SKIP_LABEL = "no-release"
const PUBLISHED_FILES = {
  "@oliveiraswell/ds":
    /^packages\/design-system\/(theme\.css|package\.json|src\/(?!.*\.(test|stories)\.).+\.(ts|tsx|css))$/,
  "@oliveiraswell/eslint-config":
    /^packages\/eslint-config\/(index\.mjs|prettier\.cjs|package\.json)$/,
  "@oliveiraswell/eslint-config-next": /^packages\/eslint-config-next\/(index\.mjs|package\.json)$/,
  "@oliveiraswell/eslint-config-node": /^packages\/eslint-config-node\/(index\.mjs|package\.json)$/,
}
const ENTRY_LINE = /^\s*['"]?([^'":\s]+)['"]?\s*:\s*(patch|minor|major)\s*$/
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/

const namesPackage = (entry: string, name: string) =>
  (FRONTMATTER.exec(entry)?.[1] ?? "")
    .split("\n")
    .some((line) => ENTRY_LINE.exec(line)?.[1] === name)

/**
 * True when a published file changed and nothing covers it: no entry names its
 * package and the PR is not labeled to skip the check. The caller only lists
 * package.json when exports or dependencies changed.
 */
export const needsEntry = ({
  changedFiles,
  entryContents,
  labels,
}: {
  changedFiles: string[]
  entryContents: string[]
  labels: string[]
}) =>
  !labels.includes(SKIP_LABEL) &&
  Object.entries(PUBLISHED_FILES).some(
    ([name, published]) =>
      changedFiles.some((file) => published.test(file)) &&
      !entryContents.some((entry) => namesPackage(entry, name)),
  )
