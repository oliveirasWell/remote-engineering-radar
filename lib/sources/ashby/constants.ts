export const ASHBY_SOURCE_NAME = 'ashby';

export const ASHBY_API_BASE_URL =
  'https://api.ashbyhq.com/posting-api/job-board';

export const ASHBY_BOARD_NAMES: readonly string[] = [
  'linear',
  'posthog',
  'supabase',
  'replit',
  'vanta',
  'resend',
  // Brazilian; checked 2026-11-19 (105 roles, few remote yet).
  'nubank',
  // AI and forward deployed roles, checked 2026-12-25.
  'cohere',
  'deepgram',
  'elevenlabs',
  'langchain',
  'cognition',
  'rula',
  'docker',
  'camunda',
  'n8n',
  'livekit',
  'ema',
  'clickup',
  'openrouter',
  'voize',
];

/** Company names for seeds whose board name is not the company's name. */
export const ASHBY_SEED_COMPANY_NAMES: Readonly<Record<string, string>> = {
  cohere: 'Cohere',
  deepgram: 'Deepgram',
  elevenlabs: 'ElevenLabs',
  langchain: 'LangChain',
  cognition: 'Cognition',
  rula: 'Rula',
  docker: 'Docker',
  camunda: 'Camunda',
  livekit: 'LiveKit',
  ema: 'Ema',
  clickup: 'ClickUp',
  openrouter: 'OpenRouter',
};
