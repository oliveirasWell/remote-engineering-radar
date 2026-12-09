import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/ingest.yml', import.meta.url),
  'utf8',
);
const steps = workflow.split(/^      - /m).slice(1);

const stepIndex = (pattern: RegExp): number =>
  steps.findIndex((step) => pattern.test(step));

describe('ingest workflow quality gate', () => {
  it('runs the quality check immediately after a successful ingest and fails that step', () => {
    const ingest = stepIndex(/\brun: pnpm ingest\s/);
    const quality = stepIndex(/pnpm ingest:quality/);

    expect(quality).toBe(ingest + 1);
    expect(steps[quality]).toContain("steps.ingest.outcome == 'success'");
    expect(steps[quality]).not.toContain('continue-on-error');
  });

  it('keeps metrics and the digest runnable after the quality step fails', () => {
    const metrics = steps.find((step) =>
      step.includes('pnpm --silent metrics:sources'),
    );
    const digest = steps.find((step) => step.includes('pnpm newsletter:send'));

    expect(metrics).toContain('(success() || failure())');
    expect(metrics).toContain("steps.ingest.outcome == 'success'");
    expect(digest).toContain('(success() || failure())');
    expect(digest).toContain("github.event_name == 'schedule'");
  });

  it('keeps digest and metrics from failing the run and reports their outcomes', () => {
    const metrics = steps.find((step) =>
      step.includes('pnpm --silent metrics:sources'),
    );
    const digest = steps.find((step) => step.includes('pnpm newsletter:send'));
    const alert = steps.find((step) =>
      step.includes('scripts/ingest-step-alert.ts'),
    );

    expect(metrics).toContain('continue-on-error: true');
    expect(digest).toContain('continue-on-error: true');
    expect(digest).toContain('TODO(SPEC-040)');
    expect(alert).toContain("steps.metrics.outcome == 'failure'");
    expect(alert).toContain("steps.digest.outcome == 'failure'");
    expect(alert).toContain('METRICS_OUTCOME:');
    expect(alert).toContain('DIGEST_OUTCOME:');
    expect(alert).not.toContain('continue-on-error');
  });
});
