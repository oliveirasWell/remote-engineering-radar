import { collectRawResponse, isRawCaptureActive } from './raw-fetch-context';

export const SOURCE_REQUEST_TIMEOUT_MS = 15_000;
// Greenhouse and Ashby return a whole board in one response.
export const SOURCE_MAX_RESPONSE_BYTES = 20_000_000;
const SOURCE_MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 5_000;
const UNHINTED_RETRY_DELAYS_MS = [2_000, 5_000] as const;

type ResponseDeadline = {
  controller: AbortController;
  timeout: ReturnType<typeof setTimeout>;
};

const responseDeadlines = new WeakMap<Response, ResponseDeadline>();
const requestUrls = new WeakMap<Response, string>();

const requestUrl = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.toString() : input.url;
};

const isRateLimited = (response: Response): boolean =>
  response.status === 403 &&
  (response.headers.has('retry-after') ||
    response.headers.get('x-ratelimit-remaining')?.trim() === '0');

const isRetryableResponse = (response: Response): boolean =>
  response.status === 403 ||
  response.status === 408 ||
  response.status === 429 ||
  response.status >= 500;

const retryAfterDelay = (value: string | null): number | undefined => {
  if (value === null) {
    return undefined;
  }

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
};

const rateLimitResetDelay = (value: string | null): number | undefined => {
  if (value === null) {
    return undefined;
  }

  const resetAtSeconds = Number(value);
  return Number.isFinite(resetAtSeconds)
    ? Math.max(0, resetAtSeconds * 1000 - Date.now())
    : undefined;
};

const retryDelay = (
  response: Response,
  attempt: number,
): number | undefined => {
  const headerDelay =
    retryAfterDelay(response.headers.get('retry-after')) ??
    rateLimitResetDelay(response.headers.get('x-ratelimit-reset'));

  if (headerDelay !== undefined) {
    return headerDelay <= MAX_RETRY_DELAY_MS ? headerDelay : undefined;
  }

  // A 429 (Greenhouse) or a bare 403 (GetOnBrd) without headers gives no hint of
  // when to come back, so wait longer than for a transient error.
  return response.status === 429 ||
    (response.status === 403 && !isRateLimited(response))
    ? UNHINTED_RETRY_DELAYS_MS[attempt]
    : Math.min(RETRY_BASE_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
};

const wait = async (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const readChunk = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  deadline: ResponseDeadline | undefined,
): Promise<ReadableStreamReadResult<Uint8Array>> => {
  if (!deadline) {
    return reader.read();
  }

  const signal = deadline.controller.signal;
  if (signal.aborted) {
    throw signal.reason;
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    reader.read().then(
      (result) => {
        signal.removeEventListener('abort', onAbort);
        resolve(result);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
};

type FetchOutcome = { response: Response } | { error: unknown };

const settle = async (
  request: () => Promise<Response>,
): Promise<FetchOutcome> => {
  try {
    return { response: await request() };
  } catch (error) {
    return { error };
  }
};

const attemptFetch = async (
  input: RequestInfo | URL,
  fetchImpl: typeof fetch,
  init: RequestInit | undefined,
  attempt: number,
): Promise<Response> => {
  const lastAttempt = attempt === SOURCE_MAX_ATTEMPTS - 1;
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SOURCE_REQUEST_TIMEOUT_MS,
  );

  const outcome = await settle(() =>
    fetchImpl(input, { ...init, signal: controller.signal }),
  );

  if ('error' in outcome) {
    clearTimeout(timeout);
    if (lastAttempt) {
      throw outcome.error;
    }
    await wait(RETRY_BASE_DELAY_MS * 2 ** attempt);
    return attemptFetch(input, fetchImpl, init, attempt + 1);
  }

  const { response } = outcome;
  const delay =
    !lastAttempt && isRetryableResponse(response)
      ? retryDelay(response, attempt)
      : undefined;
  if (delay === undefined) {
    responseDeadlines.set(response, { controller, timeout });
    return response;
  }

  clearTimeout(timeout);
  void response.body?.cancel().catch(() => {});
  await wait(delay);
  return attemptFetch(input, fetchImpl, init, attempt + 1);
};

export const fetchWithRetry = async (
  input: RequestInfo | URL,
  fetchImpl: typeof fetch,
  init?: RequestInit,
): Promise<Response> => {
  const response = await attemptFetch(input, fetchImpl, init, 0);
  requestUrls.set(response, requestUrl(input));
  return response;
};

/** One chunk per call, carrying the text and byte count read so far. */
const readBody = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  deadline: ResponseDeadline | undefined,
  decoder: TextDecoder,
  body = '',
  bytesRead = 0,
): Promise<string> => {
  const result = await readChunk(reader, deadline);
  if (result.done) {
    return body + decoder.decode();
  }

  const totalBytes = bytesRead + result.value.byteLength;
  if (totalBytes > SOURCE_MAX_RESPONSE_BYTES) {
    throw new Error('Source response exceeded the size limit');
  }
  return readBody(
    reader,
    deadline,
    decoder,
    body + decoder.decode(result.value, { stream: true }),
    totalBytes,
  );
};

export const readTextResponse = async (response: Response): Promise<string> => {
  const deadline = responseDeadlines.get(response);
  const reader = response.body?.getReader();

  try {
    const contentLengthHeader = response.headers.get('content-length');
    const contentLength =
      contentLengthHeader === null ? undefined : Number(contentLengthHeader);
    if (
      contentLength !== undefined &&
      Number.isFinite(contentLength) &&
      contentLength > SOURCE_MAX_RESPONSE_BYTES
    ) {
      throw new Error('Source response exceeded the size limit');
    }

    const text = await (reader
      ? readBody(reader, deadline, new TextDecoder())
      : '');
    collectRawResponse(
      response,
      requestUrls.get(response) ?? response.url,
      text,
    );
    return text;
  } finally {
    if (deadline) {
      clearTimeout(deadline.timeout);
      responseDeadlines.delete(response);
    }
    void reader?.cancel().catch(() => {});
  }
};

export const readJsonResponse = async <T>(response: Response): Promise<T> =>
  JSON.parse(await readTextResponse(response)) as T;

export const discardResponse = async (response: Response): Promise<void> => {
  // A captured error page is part of the bronze log. Reading it must not
  // replace the adapter's HTTP error.
  if (isRawCaptureActive()) {
    try {
      await readTextResponse(response);
      return;
    } catch {
      // Fall through and cancel the unread remainder.
    }
  }
  const deadline = responseDeadlines.get(response);
  if (deadline) {
    clearTimeout(deadline.timeout);
    responseDeadlines.delete(response);
  }
  await response.body?.cancel().catch(() => {});
};
