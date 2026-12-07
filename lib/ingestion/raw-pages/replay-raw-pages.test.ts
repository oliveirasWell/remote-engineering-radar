import page1 from '@/lib/sources/greenhouse/fixtures/jobs-page-1.json';
import { GREENHOUSE_SOURCE_NAME } from '@/lib/sources/greenhouse/constants';
import { YCOMBINATOR_SOURCE_NAME } from '@/lib/sources/ycombinator/constants';
import {
  REPLAY_MISSING_BOARD,
  REPLAY_UNEXPECTED_SHAPE,
  replayHttpError,
  replayRawPages,
  replayUnsupportedSource,
} from './replay-raw-pages';

const PAGE_URL = 'https://boards-api.greenhouse.io/v1/boards/acme/jobs';
const BOARD = 'acme';
const UNKNOWN_SOURCE = 'not-a-source';
const EMPTY_YC_HTML =
  '<div data-page="{&quot;props&quot;:{&quot;jobPostings&quot;:[]}}"></div>';

describe('replayRawPages', () => {
  it('normalizes a greenhouse page through the current normalizer', () => {
    const result = replayRawPages([
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
    ]);

    expect(result.failures).toEqual([]);
    expect(result.jobs.map((job) => job.sourceJobId)).toEqual(['4001', '4002']);
    expect(result.jobs[0]?.source).toBe(GREENHOUSE_SOURCE_NAME);
  });

  it('reports a missing board, an HTTP error, a bad shape, and an unknown source', () => {
    const result = replayRawPages([
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: null,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: `${PAGE_URL}?failed`,
        httpStatus: 500,
        body: page1,
      },
      {
        source: GREENHOUSE_SOURCE_NAME,
        board: BOARD,
        url: `${PAGE_URL}?shape`,
        httpStatus: 200,
        body: { unexpected: true },
      },
      {
        source: UNKNOWN_SOURCE,
        board: null,
        url: PAGE_URL,
        httpStatus: 200,
        body: page1,
      },
    ]);

    expect(result.jobs).toEqual([]);
    expect(result.failures.map((failure) => failure.error)).toEqual([
      REPLAY_MISSING_BOARD,
      replayHttpError(500),
      REPLAY_UNEXPECTED_SHAPE,
      replayUnsupportedSource(UNKNOWN_SOURCE),
    ]);
  });

  it('replays a Y Combinator HTML page stored as text', () => {
    const result = replayRawPages([
      {
        source: YCOMBINATOR_SOURCE_NAME,
        board: null,
        url: 'https://www.ycombinator.com/jobs',
        httpStatus: 200,
        body: { text: EMPTY_YC_HTML },
      },
    ]);

    expect(result.failures).toEqual([]);
    expect(result.jobs).toEqual([]);
  });
});
