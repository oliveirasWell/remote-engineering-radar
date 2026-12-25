import { LOCALE_COOKIE } from '../messages';

/**
 * Any page path without a locale prefix: no `/pt-BR` or `/en` segment, no
 * framework or API route, and no dot, so files such as /sitemap.xml and
 * /opengraph-image.jpg are served untouched.
 */
const UNPREFIXED_PAGE = '(?!(?:pt-BR|en)(?:/|$)|_next/|api/)[^.]+';

const RETURNING_PORTUGUESE_READER = [
  { type: 'cookie' as const, key: LOCALE_COOKIE, value: 'pt-BR' },
];

/** English keeps its unprefixed URLs; the app renders them under app/[lang]. */
export const LOCALE_REWRITES = [
  ...(['/', '/pt-BR'] as const).flatMap((source) =>
    ['country', 'focus'].map((key) => ({
      source,
      has: [{ type: 'query' as const, key }],
      destination: source === '/' ? '/en/filtered' : '/pt-BR/filtered',
    })),
  ),
  { source: '/', destination: '/en' },
  { source: `/:path(${UNPREFIXED_PAGE})`, destination: '/en/:path' },
];

export const LOCALE_REDIRECTS = [
  // One URL per English page.
  { source: '/en', destination: '/', permanent: true },
  { source: '/en/:path*', destination: '/:path*', permanent: true },
  // The filtered home is a rewrite target; requested by its own path it would
  // duplicate the home page.
  { source: '/filtered', destination: '/', permanent: true },
  { source: '/pt-BR/filtered', destination: '/pt-BR', permanent: true },
  // The language picker's cookie keeps a reader in Portuguese. There is no
  // Accept-Language redirect: crawlers send none.
  {
    source: '/',
    has: RETURNING_PORTUGUESE_READER,
    destination: '/pt-BR',
    permanent: false,
  },
  {
    source: `/:path(${UNPREFIXED_PAGE})`,
    has: RETURNING_PORTUGUESE_READER,
    destination: '/pt-BR/:path',
    permanent: false,
  },
];
