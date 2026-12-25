export const GREENHOUSE_SOURCE_NAME = 'greenhouse';

export const GREENHOUSE_API_BASE_URL =
  'https://boards-api.greenhouse.io/v1/boards';

export const GREENHOUSE_JOBS_PER_PAGE = 100;

export const GREENHOUSE_BOARD_TOKENS: readonly string[] = [
  'gitlab',
  'quintoandar',
  'vtex',
  'doximity',
  'grafanalabs',
  // Brazilian tech companies with public boards, checked 2026-11-19.
  'gympass',
  'jusbrasil',
  'wildlifestudios',
  'ebanx',
  'rdstation',
  'stone',
  'c6bank',
  'ifoodcarreiras',
  'ifoodcampanhas',
  // AI and forward deployed roles, checked 2026-12-25. Anthropic, Databricks
  // and Nebius exceed SOURCE_MAX_RESPONSE_BYTES.
  'cresta',
  'gleanwork',
  'arizeai',
  'snorkelai',
  'humeai',
];

/** Company names for seeds whose board token is not the company's name. */
export const GREENHOUSE_SEED_COMPANY_NAMES: Readonly<Record<string, string>> = {
  gympass: 'Wellhub',
  ifoodcarreiras: 'iFood',
  ifoodcampanhas: 'iFood',
  wildlifestudios: 'Wildlife Studios',
  rdstation: 'RD Station',
  c6bank: 'C6 Bank',
  cresta: 'Cresta',
  gleanwork: 'Glean',
  arizeai: 'Arize AI',
  snorkelai: 'Snorkel AI',
  humeai: 'Hume AI',
};
