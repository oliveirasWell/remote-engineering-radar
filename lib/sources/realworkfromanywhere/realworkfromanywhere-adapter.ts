import type { JobSource } from "../types"
import { fetchRssFeeds } from "../rss"
import { REALWORKFROMANYWHERE_FEEDS, REALWORKFROMANYWHERE_SOURCE_NAME } from "./constants"
import { parseRealWorkFromAnywhereFeed } from "./parse-realworkfromanywhere-feed"

export type RealWorkFromAnywhereAdapterOptions = {
  fetch?: typeof fetch
}

export const createRealWorkFromAnywhereAdapter = (
  options: RealWorkFromAnywhereAdapterOptions = {},
): JobSource => ({
  name: REALWORKFROMANYWHERE_SOURCE_NAME,
  fetchJobs: async () => {
    const { jobs, failedBoards } = await fetchRssFeeds({
      sourceName: REALWORKFROMANYWHERE_SOURCE_NAME,
      label: "Real Work From Anywhere",
      feeds: REALWORKFROMANYWHERE_FEEDS,
      feedUrl: (feed) => feed,
      parse: parseRealWorkFromAnywhereFeed,
      fetch: options.fetch ?? fetch,
    })

    if (failedBoards.length === REALWORKFROMANYWHERE_FEEDS.length) {
      throw new Error("Real Work From Anywhere failed on every feed")
    }

    return {
      jobs,
      // The feeds hold the last 30 days only, so absence closes nothing.
      complete: false,
      ...(failedBoards.length > 0 ? { failedBoards } : {}),
    }
  },
})
