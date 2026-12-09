import { INGEST_BOARD_CONCURRENCY } from '@/lib/concurrency/constants';
import type { JobSource, NormalizedJob } from '../types';
import { fetchBoards } from '../fetch-boards';
import { withRawBoard } from '../raw-fetch-context';
import {
  discardResponse,
  fetchWithRetry,
  readJsonResponse,
} from '../fetch-json';
import { LEVER_API_BASE_URL, LEVER_SOURCE_NAME } from './constants';
import { normalizeLeverJob, type LeverJobRecord } from './normalize-lever-job';

export type LeverAdapterOptions = {
  boardSlugs: string[];
  companyNamesByBoard?: Readonly<Record<string, string>>;
  logFailures?: boolean;
  fetch?: typeof fetch;
  boardConcurrency?: number;
};

const isJobRecord = (value: unknown): value is LeverJobRecord =>
  Boolean(value && typeof value === 'object' && 'id' in value);

const buildBoardUrl = (boardSlug: string): string =>
  `${LEVER_API_BASE_URL}/${encodeURIComponent(boardSlug)}?mode=json`;

const fetchBoardJobs = async (
  boardSlug: string,
  fetchImpl: typeof fetch,
): Promise<NormalizedJob[]> => {
  const response = await fetchWithRetry(buildBoardUrl(boardSlug), fetchImpl);

  if (!response.ok) {
    await discardResponse(response);
    throw Object.assign(
      new Error(`Lever request failed for ${boardSlug}: ${response.status}`),
      {
        status: response.status,
      },
    );
  }

  const payload = await readJsonResponse<unknown>(response);
  if (!Array.isArray(payload)) {
    throw new Error(`Lever response has an unexpected shape for ${boardSlug}`);
  }

  const records = payload.filter(isJobRecord);
  if (payload.length > 0 && records.length === 0) {
    throw new Error(`Lever response has no valid job records for ${boardSlug}`);
  }

  return records.flatMap(
    (record) => normalizeLeverJob(record, boardSlug) ?? [],
  );
};

export const createLeverAdapter = (options: LeverAdapterOptions): JobSource => {
  const fetchImpl = options.fetch ?? fetch;

  return {
    name: LEVER_SOURCE_NAME,
    fetchJobs: async () => {
      const { jobs, complete, failedBoards } = await fetchBoards(
        options.boardSlugs,
        options.boardConcurrency ?? INGEST_BOARD_CONCURRENCY,
        async (boardSlug) => {
          const boardJobs = await withRawBoard(boardSlug, () =>
            fetchBoardJobs(boardSlug, fetchImpl),
          );
          return boardJobs.map((job) => ({
            ...job,
            company: {
              ...job.company,
              name:
                options.companyNamesByBoard?.[boardSlug] ?? job.company.name,
            },
          }));
        },
        { sourceName: LEVER_SOURCE_NAME, logFailures: options.logFailures },
      );

      return {
        jobs,
        complete,
        ...(failedBoards.length > 0 ? { failedBoards } : {}),
      };
    },
  };
};
