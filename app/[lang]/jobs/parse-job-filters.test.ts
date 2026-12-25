import {
  JOB_SEARCH_MAX_LENGTH,
  JOBS_MAX_PAGE,
  JOBS_PAGE_LIMIT,
} from './constants';
import { parseJobFilters } from './parse-job-filters';

describe('parseJobFilters', () => {
  it('collapses default remote and score-zero spellings into the unfiltered cache key', () => {
    for (const minimumScore of ['0', '00', '000', ' 0 ']) {
      expect(
        parseJobFilters({ remote: ' REMOTE ', minimumScore }),
      ).toStrictEqual(parseJobFilters({}));
    }
  });
  it('drops ambiguous repeated query parameters', () => {
    expect(
      parseJobFilters({
        technology: ['React', 'TypeScript'],
        minimumScore: ['10', '90'],
      }),
    ).toEqual({
      technology: undefined,
      seniority: undefined,
      remote: undefined,
      location: undefined,
      minimumScore: undefined,
      limit: JOBS_PAGE_LIMIT,
    });
  });

  it('keeps single values and rejects an out-of-range score', () => {
    expect(
      parseJobFilters({ technology: ' React ', minimumScore: '900' }),
    ).toMatchObject({ technology: 'React', minimumScore: undefined });
    expect(parseJobFilters({ minimumScore: '90' })).toMatchObject({
      minimumScore: 90,
    });
  });

  it('drops filter values outside the known domain', () => {
    // Every distinct value is a separate `use cache` key and therefore a
    // separate database read, so unknown values must not reach the query.
    expect(
      parseJobFilters({
        technology: 'not-a-tracked-technology',
        seniority: 'wizard',
        remote: 'lunar',
        country: 'atlantis',
        focus: 'quantum-ops',
      }),
    ).toEqual({
      technology: undefined,
      seniority: undefined,
      remote: undefined,
      country: undefined,
      focus: undefined,
      minimumScore: undefined,
      limit: JOBS_PAGE_LIMIT,
    });
  });

  it('keeps values inside the known domain', () => {
    expect(
      parseJobFilters({
        technology: 'react',
        seniority: 'Senior',
        remote: 'hybrid',
        country: 'Brazil',
        focus: ' Cloud-Ops ',
      }),
    ).toMatchObject({
      technology: 'React',
      seniority: 'senior',
      remote: 'hybrid',
      country: 'brazil',
      focus: 'cloud-ops',
    });
  });

  it('accepts a slug-shaped company and rejects anything else', () => {
    expect(parseJobFilters({ company: ' Acme-Robotics ' })).toMatchObject({
      company: 'acme-robotics',
    });
    for (const company of [
      'acme robotics',
      '../acme',
      '-acme',
      'a'.repeat(81),
    ]) {
      expect(parseJobFilters({ company })).toMatchObject({
        company: undefined,
      });
    }
  });

  it('trims, collapses, and caps the search text', () => {
    expect(parseJobFilters({ q: '  Staff \u0000\n React ' }).q).toBe(
      'Staff React',
    );
    expect(parseJobFilters({ q: 'a'.repeat(500) }).q).toHaveLength(
      JOB_SEARCH_MAX_LENGTH,
    );
    for (const q of [undefined, '', '   ', '\u0000', ['react', 'node']]) {
      expect(parseJobFilters({ q }).q).toBeUndefined();
    }
  });

  it('reads a positive page and treats page 1 and invalid values alike', () => {
    expect(parseJobFilters({ page: ' 2 ' }).page).toBe(2);
    for (const page of [
      undefined,
      '',
      '0',
      '1',
      '001',
      '-2',
      '1.5',
      '2e1',
      'two',
      ['2', '3'],
    ]) {
      expect(parseJobFilters({ page })).toStrictEqual(parseJobFilters({}));
    }
  });

  it('collapses every page past the cap into one value', () => {
    expect(parseJobFilters({ page: String(JOBS_MAX_PAGE) }).page).toBe(
      JOBS_MAX_PAGE,
    );
    for (const page of [String(JOBS_MAX_PAGE + 1), '9'.repeat(400)]) {
      expect(parseJobFilters({ page }).page).toBe(JOBS_MAX_PAGE + 1);
    }
  });
});
