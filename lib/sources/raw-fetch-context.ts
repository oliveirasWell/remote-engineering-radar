import { AsyncLocalStorage } from 'node:async_hooks';
import { JOOBLE_API_BASE_URL } from './jooble/constants';

export type RawPageCapture = {
  source: string;
  board: string | null;
  url: string;
  httpStatus: number;
  fetchedAt: Date;
  bodyText: string;
};

type RawFetchStore = {
  source: string;
  board: string | null;
  collect: (page: RawPageCapture) => void;
};

const rawFetchStorage = new AsyncLocalStorage<RawFetchStore>();
const joobleOrigin = new URL(JOOBLE_API_BASE_URL).origin;

/** The Jooble partner key is the last path segment. Never store it. */
export const redactRawPageUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    return parsed.origin === joobleOrigin ? `${parsed.origin}/api/` : url;
  } catch {
    return url;
  }
};

export const isRawCaptureActive = (): boolean =>
  rawFetchStorage.getStore() !== undefined;

export const collectRawResponse = (
  response: Response,
  url: string,
  bodyText: string,
): void => {
  const store = rawFetchStorage.getStore();
  if (!store) {
    return;
  }
  try {
    store.collect({
      source: store.source,
      board: store.board,
      url: redactRawPageUrl(url),
      httpStatus: response.status,
      fetchedAt: new Date(),
      bodyText,
    });
  } catch (error) {
    console.error(
      `Raw page capture failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

export const withRawSource = async <T>(
  source: string,
  collect: (page: RawPageCapture) => void,
  run: () => Promise<T>,
): Promise<T> => rawFetchStorage.run({ source, board: null, collect }, run);

export const withRawBoard = async <T>(
  board: string,
  run: () => Promise<T>,
): Promise<T> => {
  const store = rawFetchStorage.getStore();
  return store ? rawFetchStorage.run({ ...store, board }, run) : run();
};
