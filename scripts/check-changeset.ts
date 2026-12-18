import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { needsEntry } from './needs-entry';

const BASE_REF = process.env.BASE_REF ?? 'origin/main';
const PACKAGE_JSON = 'packages/design-system/package.json';
const PUBLISHED_KEYS = ['exports', 'dependencies', 'peerDependencies'];

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);

const publishedManifest = (manifest: string) => {
  const parsed = JSON.parse(manifest) as Record<string, unknown>;
  return JSON.stringify(PUBLISHED_KEYS.map((key) => parsed[key]));
};

// A version or script change alone is not a change to what consumers get.
const manifestChanged = () =>
  publishedManifest(
    execFileSync('git', ['show', `${BASE_REF}:${PACKAGE_JSON}`], {
      encoding: 'utf8',
    }),
  ) !== publishedManifest(readFileSync(PACKAGE_JSON, 'utf8'));

const changedFiles = git('diff', '--name-only', `${BASE_REF}...HEAD`).filter(
  (file) => file !== PACKAGE_JSON || manifestChanged(),
);
const entryFiles = git(
  'diff',
  '--name-only',
  '--diff-filter=A',
  `${BASE_REF}...HEAD`,
  '--',
  '.changeset/*.md',
).filter((file) => file !== '.changeset/README.md');

const missing = needsEntry({
  changedFiles,
  entryContents: entryFiles.map((file) => readFileSync(file, 'utf8')),
  labels: (process.env.PR_LABELS ?? '').split(',').filter(Boolean),
});

if (missing) {
  console.error(
    'This PR changes published design-system files without a change entry.\n' +
      'Run `pnpm changeset`, or add the no-release label for an internal change.',
  );
  process.exit(1);
}
