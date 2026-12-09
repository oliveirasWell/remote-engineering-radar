import { mapWithConcurrency } from '@/lib/concurrency/map-with-concurrency';
import { boardFailure } from './board-failure';
import type { BoardFailure, NormalizedJob } from './types';

export const fetchBoards = async (
  boards: readonly string[],
  concurrency: number,
  fetchBoard: (board: string) => Promise<NormalizedJob[]>,
  options: { sourceName: string; logFailures?: boolean },
): Promise<{
  jobs: NormalizedJob[];
  complete: boolean;
  failedBoards: BoardFailure[];
}> => {
  const outcomes = await mapWithConcurrency(
    boards,
    concurrency,
    async (board) => {
      try {
        return { jobs: await fetchBoard(board) };
      } catch (error) {
        const failure = boardFailure(board, error);
        if (options.logFailures !== false) {
          console.error(
            `Source ${options.sourceName} board ${board} failed: ${failure.status ?? failure.error}`,
          );
        }
        return { jobs: [] as NormalizedJob[], failure };
      }
    },
  );
  const failedBoards = outcomes.flatMap((outcome) =>
    outcome.failure ? [outcome.failure] : [],
  );
  return {
    jobs: outcomes.flatMap((outcome) => outcome.jobs),
    complete: failedBoards.length === 0,
    failedBoards,
  };
};
