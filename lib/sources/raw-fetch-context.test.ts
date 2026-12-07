import { asFetch, jsonResponse } from '@/test/http';
import {
  discardResponse,
  fetchWithRetry,
  readJsonResponse,
} from './fetch-json';
import { JOOBLE_API_BASE_URL } from './jooble/constants';
import {
  withRawBoard,
  withRawSource,
  type RawPageCapture,
} from './raw-fetch-context';

const PAGE_URL = 'https://boards-api.greenhouse.io/v1/boards/acme/jobs';
const BOARD = 'acme';
const SOURCE = 'greenhouse';
const JOOBLE_KEY = 'test-jooble-key';
const PAGE = { jobs: [{ id: 1 }] };

const capture = async (
  run: () => Promise<void>,
  source = SOURCE,
): Promise<RawPageCapture[]> => {
  const pages: RawPageCapture[] = [];
  await withRawSource(source, (page) => pages.push(page), run);
  return pages;
};

describe('raw page capture', () => {
  it('records a successful JSON page and the board from the fetch context', async () => {
    const pages = await capture(() =>
      withRawBoard(BOARD, async () => {
        const response = await fetchWithRetry(
          PAGE_URL,
          asFetch(async () => jsonResponse(PAGE)),
        );
        await readJsonResponse(response);
      }),
    );

    expect(pages).toEqual([
      expect.objectContaining({
        source: SOURCE,
        board: BOARD,
        url: PAGE_URL,
        httpStatus: 200,
        bodyText: JSON.stringify(PAGE),
      }),
    ]);
  });

  it('records a discarded error page without hiding the status from the caller', async () => {
    const pages = await capture(() =>
      withRawBoard(BOARD, async () => {
        const response = await fetchWithRetry(
          PAGE_URL,
          asFetch(async () => jsonResponse({ error: 'nope' }, 500)),
        );
        expect(response.status).toBe(500);
        await discardResponse(response);
      }),
    );

    expect(pages).toEqual([
      expect.objectContaining({
        source: SOURCE,
        board: BOARD,
        httpStatus: 500,
        bodyText: JSON.stringify({ error: 'nope' }),
      }),
    ]);
  });

  it('strips the Jooble partner key from the stored URL', async () => {
    const url = `${JOOBLE_API_BASE_URL}${JOOBLE_KEY}`;
    const pages = await capture(async () => {
      const response = await fetchWithRetry(
        url,
        asFetch(async () => jsonResponse(PAGE)),
      );
      await readJsonResponse(response);
    }, 'jooble');

    expect(pages[0]?.url).toBe(`${new URL(JOOBLE_API_BASE_URL).origin}/api/`);
    expect(pages[0]?.url).not.toContain(JOOBLE_KEY);
  });

  it('keeps the response when the collector throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(
        withRawSource(
          SOURCE,
          () => {
            throw new Error('collector failed');
          },
          async () => {
            const response = await fetchWithRetry(
              PAGE_URL,
              asFetch(async () => jsonResponse(PAGE)),
            );
            return readJsonResponse(response);
          },
        ),
      ).resolves.toEqual(PAGE);
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it('does not record a page when no ingest collector is active', async () => {
    const response = await fetchWithRetry(
      PAGE_URL,
      asFetch(async () => jsonResponse(PAGE)),
    );

    await expect(readJsonResponse(response)).resolves.toEqual(PAGE);
  });
});
