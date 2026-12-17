import markdown from '@eslint/markdown';
import { RuleTester } from 'eslint';
import rule from './changeset-entry.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const PACKAGE = '@oliveiraswell/ds';
const ENTRY_FILE = '.changeset/quiet-pans-sing.md';
const CHANGELOG_FILE = 'packages/design-system/CHANGELOG.md';
const OPTIONS = [{ packages: [PACKAGE], version: '1.1.0' }];

const entry = (bump, body) => `---\n'${PACKAGE}': ${bump}\n---\n\n${body}\n`;
const GOOD = 'Add a Combobox with keyboard navigation.';

const tester = new RuleTester({
  plugins: { markdown },
  language: 'markdown/commonmark',
  languageOptions: { frontmatter: 'yaml' },
});

tester.run('changeset-entry', rule, {
  valid: [
    { filename: ENTRY_FILE, options: OPTIONS, code: entry('minor', GOOD) },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: entry('major', `${GOOD}\n\nMigration: rename the prop.`),
    },
    {
      filename: CHANGELOG_FILE,
      options: OPTIONS,
      code: '# Changelog\n\n## 1.1.0\n\n- Added things.\n\n## 0.1.0\n\n- First.\n',
    },
  ],
  invalid: [
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: `---\n'left-pad': minor\n---\n\n${GOOD}\n`,
      errors: [{ messageId: 'unknownPackage' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: `---\n'${PACKAGE}': huge\n---\n\n${GOOD}\n`,
      errors: [{ messageId: 'unknownBump' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: `${GOOD}\n`,
      errors: [{ messageId: 'missingFrontmatter' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: entry('patch', 'fix'),
      errors: [{ messageId: 'badSummary' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: entry('patch', 'add a combobox with keyboard navigation.'),
      errors: [{ messageId: 'badSummary' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: entry('patch', 'Add a combobox with keyboard navigation'),
      errors: [{ messageId: 'badSummary' }],
    },
    {
      filename: ENTRY_FILE,
      options: OPTIONS,
      code: entry('major', GOOD),
      errors: [{ messageId: 'majorNeedsMigration' }],
    },
    {
      filename: CHANGELOG_FILE,
      options: OPTIONS,
      code: '# Changelog\n\n## 1.0.0\n\n- Added.\n',
      errors: [{ messageId: 'topVersionMismatch' }],
    },
    {
      filename: CHANGELOG_FILE,
      options: OPTIONS,
      code: '# Changelog\n\n## 1.1.0\n\n- A.\n\n## 1.2.0\n\n- B.\n',
      errors: [{ messageId: 'versionsNotDescending' }],
    },
  ],
});
