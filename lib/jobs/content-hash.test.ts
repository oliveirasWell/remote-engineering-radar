import { contentHash } from './content-hash';

const BASE = {
  title: 'Senior Frontend Engineer',
  url: 'https://example.com/jobs/1',
  location: 'Remote LATAM',
  description: 'React TypeScript',
  remotePolicy: 'remote',
  countries: ['brazil', 'argentina'],
};

describe('contentHash', () => {
  it('ignores country order and empty optional fields', () => {
    expect(contentHash(BASE)).toBe(
      contentHash({ ...BASE, countries: ['argentina', 'brazil'] }),
    );
    expect(contentHash({ title: BASE.title, url: BASE.url })).toBe(
      contentHash({
        ...BASE,
        location: '',
        description: null,
        remotePolicy: undefined,
        countries: [],
      }),
    );
  });

  it('changes when a canonical field changes', () => {
    expect(contentHash(BASE)).not.toBe(
      contentHash({ ...BASE, title: 'Staff Frontend Engineer' }),
    );
  });
});
