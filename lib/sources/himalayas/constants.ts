export const HIMALAYAS_SOURCE_NAME = 'himalayas';
export const HIMALAYAS_API_BASE_URL = 'https://himalayas.app/jobs/api';
/** The API caps a page at 20 records and ignores any larger `limit`. */
export const HIMALAYAS_PAGE_SIZE = 20;
/**
 * About eight hours of postings (2026-12-25), so a daily ingest misses most of
 * the feed. The database size limit rules out more pages; search fills the gap.
 */
export const HIMALAYAS_MAX_PAGES = 100;
export const HIMALAYAS_SEARCH_API_URL = `${HIMALAYAS_API_BASE_URL}/search`;
export const HIMALAYAS_MAX_SEARCH_PAGES = 5;
export const HIMALAYAS_SEARCH_QUERIES: readonly string[] = [
  'forward deployed engineer',
  'applied ai engineer',
  'machine learning engineer',
  'ai engineer',
  'llm engineer',
];
/**
 * Himalayas lists every country a job is restricted to, so an empty list
 * means anyone can apply.
 */
export const HIMALAYAS_UNRESTRICTED_COUNTRIES = ['Worldwide'];
