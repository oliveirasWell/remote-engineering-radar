import type { JobSource, NormalizedJob } from "../types"
import { fetchBoards } from "../fetch-boards"
import { discardResponse, fetchWithRetry, readTextResponse } from "../fetch-json"
import { uniqueBySourceJobId } from "../unique-by-source-job-id"
import {
  WEWORKREMOTELY_FEED_BASE_URL,
  WEWORKREMOTELY_FEEDS,
  WEWORKREMOTELY_SOURCE_NAME,
} from "./constants"
import { parseWeWorkRemotelyFeed } from "./parse-weworkremotely-feed"

export type WeWorkRemotelyAdapterOptions = {
  fetch?: typeof fetch
}

const fetchFeedJobs = async (feed: string, fetchImpl: typeof fetch): Promise<NormalizedJob[]> => {
  const response = await fetchWithRetry(`${WEWORKREMOTELY_FEED_BASE_URL}/${feed}.rss`, fetchImpl)

  if (!response.ok) {
    await discardResponse(response)
    throw Object.assign(new Error(`We Work Remotely request failed for ${feed}`), {
      status: response.status,
    })
  }

  return parseWeWorkRemotelyFeed(await readTextResponse(response))
}

export const createWeWorkRemotelyAdapter = (
  options: WeWorkRemotelyAdapterOptions = {},
): JobSource => {
  const fetchImpl = options.fetch ?? fetch

  return {
    name: WEWORKREMOTELY_SOURCE_NAME,
    fetchJobs: async () => {
      // One feed at a time, so the publisher never sees a burst.
      const { jobs, failedBoards } = await fetchBoards(
        WEWORKREMOTELY_FEEDS,
        1,
        (feed) => fetchFeedJobs(feed, fetchImpl),
        { sourceName: WEWORKREMOTELY_SOURCE_NAME },
      )

      return {
        jobs: uniqueBySourceJobId(jobs),
        // The feeds hold recent postings only, so absence closes nothing.
        complete: false,
        ...(failedBoards.length > 0 ? { failedBoards } : {}),
      }
    },
  }
}
