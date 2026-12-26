export const LEVER_API_BASE_URL = 'https://api.lever.co/v0/postings';
export const LEVER_SOURCE_NAME = 'lever';

export const LEVER_BOARD_SLUGS: readonly string[] = [
  // Brazilian; checked 2026-12-25.
  'ciandt',
];

/** Company names for seeds whose board slug is not the company's name. */
export const LEVER_SEED_COMPANY_NAMES: Readonly<Record<string, string>> = {
  ciandt: 'CI&T',
};
