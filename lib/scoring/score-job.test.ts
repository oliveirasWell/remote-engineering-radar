import { scoreJob } from './score-job';

describe('scoreJob', () => {
  it('scores a high-fit Senior React TypeScript GraphQL Remote LATAM job highly', () => {
    const result = scoreJob({
      title: 'Senior Frontend Engineer',
      description: 'React, TypeScript, GraphQL',
      location: 'Remote LATAM',
      remotePolicy: 'remote',
    });

    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.reasons).toEqual(
      expect.arrayContaining([
        'React',
        'TypeScript',
        'GraphQL',
        'Senior',
        'Remote',
        'LATAM',
      ]),
    );
  });

  it('ranks high-fit jobs above weak-fit jobs', () => {
    const highFit = scoreJob({
      title: 'Senior Fullstack Engineer',
      description: 'React, TypeScript, Node.js, GraphQL',
      location: 'Remote - Brazil',
      remotePolicy: 'remote',
    });

    const weakFit = scoreJob({
      title: 'Software Engineer',
      description: 'Some JavaScript experience',
      location: 'Hybrid',
    });

    expect(highFit.score).toBeGreaterThan(weakFit.score);
  });

  it('keeps Junior React scores extremely low', () => {
    const result = scoreJob({
      title: 'Junior React Developer',
      description: 'React internship-friendly role',
      remotePolicy: 'remote',
    });

    expect(result.score).toBeLessThanOrEqual(10);
    expect(result.reasons).toContain('Junior');
  });

  it('uses stored seniority when free text does not expose the label', () => {
    const result = scoreJob({
      title: 'Desenvolvedor Frontend',
      description: 'React e TypeScript',
      seniority: 'senior',
    });

    expect(result.reasons).toContain('Senior');
  });

  it('strongly penalizes on-site-only roles', () => {
    const remote = scoreJob({
      title: 'Senior React Engineer',
      description: 'React and TypeScript',
      remotePolicy: 'remote',
    });

    const onsite = scoreJob({
      title: 'Senior React Engineer',
      description: 'React and TypeScript',
      location: 'ONSITE New York',
    });

    expect(onsite.score).toBeLessThan(remote.score);
    expect(onsite.reasons).toContain('On-site only');
  });

  it('prevents unrelated stacks from scoring high', () => {
    const result = scoreJob({
      title: 'Senior Data Engineer',
      description: 'Spark and Airflow ETL',
      remotePolicy: 'remote',
    });

    expect(result.score).toBeLessThan(40);
    expect(result.reasons).toContain('Unrelated stack');
  });

  it('is deterministic for the same input', () => {
    const input = {
      title: 'Senior React Native Engineer',
      description: 'React Native and Expo',
      location: 'Remote Americas',
      remotePolicy: 'remote' as const,
    };

    expect(scoreJob(input)).toEqual(scoreJob(input));
  });

  it('scores a senior remote Cloud & Ops job on a par with its React equivalent', () => {
    const cloudOps = scoreJob({
      title: 'Senior DevOps Engineer',
      description: 'AWS, Kubernetes, and Terraform',
      location: 'Remote LATAM',
      remotePolicy: 'remote',
    });

    const react = scoreJob({
      title: 'Senior Frontend Engineer',
      description: 'React, TypeScript, GraphQL',
      location: 'Remote LATAM',
      remotePolicy: 'remote',
    });

    expect(cloudOps.score).toBeGreaterThanOrEqual(90);
    expect(cloudOps.score).toBe(react.score);
    expect(cloudOps.reasons).toEqual(
      expect.arrayContaining(['AWS', 'Kubernetes', 'Terraform', 'Platform']),
    );
    expect(cloudOps.reasons).not.toContain('Unrelated stack');
  });

  it.each([
    { title: 'Mid-level Machine Learning Engineer', reason: 'AI' },
    {
      title: 'Mid-level Forward Deployed Engineer',
      reason: 'Forward Deployed',
    },
  ])('keeps a remote LATAM $title above zero', ({ title, reason }) => {
    const { score, reasons } = scoreJob({
      title,
      description: 'Python and Spark',
      location: 'LATAM',
      remotePolicy: 'remote',
    });

    expect(score).toBeGreaterThan(0);
    expect(reasons).toContain(reason);
  });

  it('does not pay a React job for mentioning cloud tooling', () => {
    const withCloudMentions = scoreJob({
      title: 'Senior Frontend Engineer',
      description: 'React and TypeScript, deployed with Docker on AWS',
      remotePolicy: 'remote',
    });

    const withoutCloudMentions = scoreJob({
      title: 'Senior Frontend Engineer',
      description: 'React and TypeScript',
      remotePolicy: 'remote',
    });

    expect(withCloudMentions.rawScore).toBe(withoutCloudMentions.rawScore);
  });
});
