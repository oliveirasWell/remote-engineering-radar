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
    const result = await fetchRssFeeds({
      source: REALWORKFROMANYWHERE_SOURCE_NAME,
      feeds: REALWORKFROMANYWHERE_FEEDS,
      parse: parseRealWorkFromAnywhereFeed,
      fetch: options.fetch,
    })

    if (result.failedBoards?.length === REALWORKFROMANYWHERE_FEEDS.length) {
      throw new Error("Real Work From Anywhere failed on every feed")
    }

    return result
  },
})
