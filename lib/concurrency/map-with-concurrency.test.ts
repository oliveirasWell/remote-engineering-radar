import { createAsyncLock } from './create-async-lock';
import {
  INGEST_BOARD_CONCURRENCY,
  INGEST_SOURCE_CONCURRENCY,
  readConcurrencyLimit,
} from './constants';
import { mapWithConcurrency } from './map-with-concurrency';

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

describe('readConcurrencyLimit', () => {
  it('keeps the defaults unless a positive integer is set', () => {
    expect(readConcurrencyLimit(undefined, INGEST_SOURCE_CONCURRENCY)).toBe(
      INGEST_SOURCE_CONCURRENCY,
    );
    expect(readConcurrencyLimit('  ', INGEST_BOARD_CONCURRENCY)).toBe(
      INGEST_BOARD_CONCURRENCY,
    );
    expect(readConcurrencyLimit('2', INGEST_SOURCE_CONCURRENCY)).toBe(2);
    expect(readConcurrencyLimit('0', INGEST_BOARD_CONCURRENCY)).toBe(
      INGEST_BOARD_CONCURRENCY,
    );
  });
});

describe('mapWithConcurrency', () => {
  it('returns results in input order when later items finish first', async () => {
    const results = await mapWithConcurrency(
      ['slow', 'fast'],
      2,
      async (item) => {
        await wait(item === 'slow' ? 30 : 0);
        return item;
      },
    );

    expect(results).toEqual(['slow', 'fast']);
  });

  it('keeps at most the configured number of calls in flight', async () => {
    const state = { inFlight: 0, maxInFlight: 0, started: 0 };
    const release = new Promise<void>((resolve) => {
      const watch = async (): Promise<void> => {
        if (state.started < 2) {
          await wait(5);
          return watch();
        }
        resolve();
      };
      void watch();
    });

    const pending = mapWithConcurrency([0, 1, 2, 3], 2, async () => {
      state.started += 1;
      state.inFlight += 1;
      state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
      await release;
      state.inFlight -= 1;
      return state.started;
    });

    await expect(pending).resolves.toHaveLength(4);
    expect(state.maxInFlight).toBe(2);
  });
});

describe('createAsyncLock', () => {
  it('runs the queued tasks one at a time', async () => {
    const lock = createAsyncLock();
    const state = { inFlight: 0, maxInFlight: 0 };
    const run = () =>
      lock(async () => {
        state.inFlight += 1;
        state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
        await wait(15);
        state.inFlight -= 1;
      });

    await Promise.all([run(), run(), run()]);

    expect(state.maxInFlight).toBe(1);
  });
});
