import { normalizeCountryName } from '@/lib/jobs/countries';

/**
 * Stored slugs also hold cities, states, and regions, so only these count as
 * countries. Georgia is left out: the slug may mean the US state.
 */
const KNOWN_COUNTRIES = [
  'Argentina',
  'Australia',
  'Austria',
  'Belgium',
  'Bolivia',
  'Brazil',
  'Bulgaria',
  'Canada',
  'Chile',
  'Colombia',
  'Costa Rica',
  'Croatia',
  'Denmark',
  'Dominican Republic',
  'Ecuador',
  'Egypt',
  'El Salvador',
  'Estonia',
  'Finland',
  'France',
  'Germany',
  'Greece',
  'Guatemala',
  'Honduras',
  'Hungary',
  'India',
  'Ireland',
  'Israel',
  'Italy',
  'Japan',
  'Latvia',
  'Lithuania',
  'Mexico',
  'Netherlands',
  'New Zealand',
  'Nicaragua',
  'Nigeria',
  'Norway',
  'Pakistan',
  'Panama',
  'Paraguay',
  'Peru',
  'Philippines',
  'Poland',
  'Portugal',
  'Romania',
  'Serbia',
  'Singapore',
  'South Africa',
  'Spain',
  'Sweden',
  'Switzerland',
  'Turkey',
  'Ukraine',
  'United Kingdom',
  'United States',
  'Uruguay',
  'Venezuela',
  'Vietnam',
] as const;

export const COUNTRY_NAMES: ReadonlyMap<string | undefined, string> = new Map(
  KNOWN_COUNTRIES.map((name) => [normalizeCountryName(name), name]),
);

/** Sources whose API returns an excerpt, never the full description. */
export const SNIPPET_ONLY_SOURCES: ReadonlySet<string> = new Set(['jooble']);
