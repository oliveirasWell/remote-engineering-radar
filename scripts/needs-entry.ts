const PACKAGE_NAME = '@oliveiraswell/ds';
const PACKAGE_DIR = 'packages/design-system';
const SKIP_LABEL = 'no-release';
const PUBLISHED_FILES = [
  `${PACKAGE_DIR}/theme.css`,
  `${PACKAGE_DIR}/package.json`,
];
const PUBLISHED_SOURCE = new RegExp(
  `^${PACKAGE_DIR}/src/(?!.*\\.(test|stories)\\.).+\\.(ts|tsx|css)$`,
);
const ENTRY_LINE = /^\s*['"]?([^'":\s]+)['"]?\s*:\s*(patch|minor|major)\s*$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

const isPublished = (file: string) =>
  PUBLISHED_FILES.includes(file) || PUBLISHED_SOURCE.test(file);

const namesPackage = (entry: string) =>
  (FRONTMATTER.exec(entry)?.[1] ?? '')
    .split('\n')
    .some((line) => ENTRY_LINE.exec(line)?.[1] === PACKAGE_NAME);

/**
 * True when a published file changed and nothing covers it: no entry names the
 * package and the PR is not labeled to skip the check. The caller only lists
 * package.json when exports or dependencies changed.
 */
export const needsEntry = ({
  changedFiles,
  entryContents,
  labels,
}: {
  changedFiles: string[];
  entryContents: string[];
  labels: string[];
}) =>
  changedFiles.some(isPublished) &&
  !labels.includes(SKIP_LABEL) &&
  !entryContents.some(namesPackage);
