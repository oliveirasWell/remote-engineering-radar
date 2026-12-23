import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/release.yml', import.meta.url),
  'utf8',
);
const steps = workflow.split(/^      - /m).slice(1);

const stepIndex = (pattern: RegExp): number =>
  steps.findIndex((step) => pattern.test(step));

describe('release workflow', () => {
  it('versions on main before publishing, without a version pull request', () => {
    const version = stepIndex(/pnpm release:version/);
    const publish = stepIndex(/publish-script: pnpm release:publish/);

    expect(steps[version]).toContain('HEAD:main');
    expect(publish).toBe(version + 1);
    expect(workflow).not.toContain('pull-requests: write');
  });
});
