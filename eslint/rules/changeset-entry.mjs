const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const ENTRY_LINE = /^\s*['"]?([^'":\s]+)['"]?\s*:\s*(\S+)\s*$/;
const BUMPS = ['patch', 'minor', 'major'];
const MIN_SUMMARY_LENGTH = 20;
const MAX_SENTENCES = 3;
const VERSION_HEADING = /^## (\d+)\.(\d+)\.(\d+)\s*$/gm;

const toVersion = ([, major, minor, patch]) =>
  [major, minor, patch].map(Number);

const compareVersions = (a, b) =>
  a.reduce((result, part, index) => result || part - b[index], 0);

const isSummaryValid = (summary) =>
  summary.length >= MIN_SUMMARY_LENGTH &&
  /^[A-Z]/.test(summary) &&
  summary.endsWith('.') &&
  summary.split(/(?<=[.!?])\s+/).length <= MAX_SENTENCES;

const checkEntry = (text, packages) => {
  const match = FRONTMATTER.exec(text);
  if (!match) {
    return [{ messageId: 'missingFrontmatter' }];
  }
  const [, header, body] = match;
  const lines = header.split('\n').map((line) => ENTRY_LINE.exec(line));
  const [summary, ...rest] = body.trim().split(/\n\s*\n/);
  return [
    ...lines.flatMap((line) => {
      if (!line) {
        return [{ messageId: 'missingFrontmatter' }];
      }
      return [
        ...(packages.includes(line[1])
          ? []
          : [{ messageId: 'unknownPackage', data: { name: line[1] } }]),
        ...(BUMPS.includes(line[2])
          ? []
          : [{ messageId: 'unknownBump', data: { bump: line[2] } }]),
      ];
    }),
    ...(isSummaryValid(summary) ? [] : [{ messageId: 'badSummary' }]),
    ...(header.includes(': major') &&
    !rest.some((paragraph) => paragraph.startsWith('Migration:'))
      ? [{ messageId: 'majorNeedsMigration' }]
      : []),
  ];
};

const checkChangelog = (text, version) => {
  const versions = [...text.matchAll(VERSION_HEADING)].map(toVersion);
  const descending = versions.every(
    (current, index) =>
      index === 0 || compareVersions(versions[index - 1], current) > 0,
  );
  return [
    ...(versions[0]?.join('.') === version
      ? []
      : [{ messageId: 'topVersionMismatch', data: { version } }]),
    ...(descending ? [] : [{ messageId: 'versionsNotDescending' }]),
  ];
};

const changesetEntry = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          packages: { type: 'array', items: { type: 'string' } },
          version: { type: 'string' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingFrontmatter:
        'A change entry starts with front matter listing "package": bump.',
      unknownPackage: '"{{name}}" is not a workspace package.',
      unknownBump: '"{{bump}}" is not patch, minor or major.',
      badSummary:
        'The summary must be 1-3 sentences, at least 20 characters, start with a capital letter and end with a period.',
      majorNeedsMigration:
        'A major entry needs a paragraph starting with "Migration:".',
      topVersionMismatch:
        'The top version heading must be {{version}}, the package.json version.',
      versionsNotDescending: 'Version headings must be in descending order.',
    },
  },
  create: (context) => ({
    root: (node) => {
      const [{ packages = [], version = '' } = {}] = context.options;
      const { text } = context.sourceCode;
      const problems = context.filename.endsWith('CHANGELOG.md')
        ? checkChangelog(text, version)
        : checkEntry(text, packages);
      problems.forEach((problem) => context.report({ node, ...problem }));
    },
  }),
};

export default changesetEntry;
