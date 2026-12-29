import type { JobSource } from "../types"
import { fetchRssFeeds } from "../rss"
import {
  WEWORKREMOTELY_FEED_BASE_URL,
  WEWORKREMOTELY_FEEDS,
  WEWORKREMOTELY_SOURCE_NAME,
} from "./constants"
import { parseWeWorkRemotelyFeed } from "./parse-weworkremotely-feed"

export type WeWorkRemotelyAdapterOptions = {
  fetch?: typeof fetch
}

export const createWeWorkRemotelyAdapter = (
  options: WeWorkRemotelyAdapterOptions = {},
): JobSource => ({
  name: WEWORKREMOTELY_SOURCE_NAME,
  fetchJobs: async () => {
    const { jobs, failedBoards } = await fetchRssFeeds({
      sourceName: WEWORKREMOTELY_SOURCE_NAME,
      label: "We Work Remotely",
      feeds: WEWORKREMOTELY_FEEDS,
      feedUrl: (feed) => `${WEWORKREMOTELY_FEED_BASE_URL}/${feed}.rss`,
      parse: parseWeWorkRemotelyFeed,
      fetch: options.fetch ?? fetch,
    })

    return {
      jobs,
      // The feeds hold recent postings only, so absence closes nothing.
      complete: false,
      ...(failedBoards.length > 0 ? { failedBoards } : {}),
    }
  },
})
