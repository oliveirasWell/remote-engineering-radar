import {
  RESEND_API_KEY_ENV,
  RESEND_FROM_ENV,
  RESEND_SEGMENT_ID_ENV,
  newsletterRequiresMessage,
} from './constants';
import { resendConfig, resendRequest } from './resend';

const API_KEY = 'test-api-key';
const SEGMENT_ID = 'test-segment';
const SENDER = 'Remote Engineering Radar <digest@mail.example.test>';
const ADDRESS = 'person@example.com';
const PROPERTY_ERROR = {
  statusCode: 422,
  name: 'validation_error',
  message:
    "The value for property 'daily_jobs_html' must be at most 2048 bytes.",
};
const BLANK_SENDERS = [undefined, '', '   '];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('resendConfig', () => {
  it('returns the trimmed sender from RESEND_FROM', () => {
    vi.stubEnv(RESEND_API_KEY_ENV, API_KEY);
    vi.stubEnv(RESEND_FROM_ENV, ` ${SENDER} `);
    vi.stubEnv(RESEND_SEGMENT_ID_ENV, SEGMENT_ID);

    expect(resendConfig()).toEqual({
      key: API_KEY,
      from: SENDER,
      segmentId: SEGMENT_ID,
    });
  });

  it.each(BLANK_SENDERS)(
    'names RESEND_FROM when the sender is missing (%j)',
    (from) => {
      vi.stubEnv(RESEND_API_KEY_ENV, API_KEY);
      vi.stubEnv(RESEND_FROM_ENV, from);
      vi.stubEnv(RESEND_SEGMENT_ID_ENV, SEGMENT_ID);

      expect(resendConfig).toThrow(
        newsletterRequiresMessage([RESEND_FROM_ENV]),
      );
    },
  );

  it('names every missing sending variable', () => {
    vi.stubEnv(RESEND_API_KEY_ENV, '');
    vi.stubEnv(RESEND_FROM_ENV, '');
    vi.stubEnv(RESEND_SEGMENT_ID_ENV, '');

    expect(resendConfig).toThrow(
      newsletterRequiresMessage([
        RESEND_API_KEY_ENV,
        RESEND_FROM_ENV,
        RESEND_SEGMENT_ID_ENV,
      ]),
    );
  });
});

describe('resendRequest errors', () => {
  const failWith = (body: BodyInit, status: number) => {
    vi.stubEnv(RESEND_API_KEY_ENV, API_KEY);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(body, { status })),
    );
    return resendRequest('/emails/batch').catch((error: Error) => error);
  };

  it('names the provider error and its message', async () => {
    const error = await failWith(JSON.stringify(PROPERTY_ERROR), 422);

    expect(error).toMatchObject({
      status: 422,
      message: `Resend request failed (422): ${PROPERTY_ERROR.name}: ${PROPERTY_ERROR.message}`,
    });
  });

  it.each([
    ADDRESS,
    `<${ADDRESS}>`,
    `/contacts/${encodeURIComponent(ADDRESS)}`,
    `key=${API_KEY}`,
  ])('redacts %s and keeps the rest on one line', async (secret) => {
    const error = await failWith(
      JSON.stringify({
        name: PROPERTY_ERROR.name,
        message: `Invalid\n${secret} value`,
      }),
      422,
    );

    expect(error).toHaveProperty(
      'message',
      `Resend request failed (422): ${PROPERTY_ERROR.name}: Invalid [redacted] value`,
    );
  });

  it('reports only the status when the body is not the error shape', async () => {
    expect(await failWith(`<p>${ADDRESS}</p>`, 502)).toHaveProperty(
      'message',
      'Resend request failed (502)',
    );
  });
});
