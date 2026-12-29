import { fetchBoards } from "./fetch-boards"
import { discardResponse, fetchWithRetry, readTextResponse } from "./fetch-json"
import type { BoardFailure, NormalizedJob } from "./types"
import { stripHtml } from "./strip-html"
import { uniqueBySourceJobId } from "./unique-by-source-job-id"

// Feed items are flat and HTML arrives entity-escaped, so no XML parser is needed.
// That also tolerates publishers that leave a bare `&` in attributes.
const readField = (item: string, tag: string): string | undefined =>
  new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`)
    .exec(item)?.[1]
    ?.trim() || undefined

export const readText = (item: string, tag: string): string | undefined => {
  const value = readField(item, tag)
  return value ? stripHtml(value) || undefined : undefined
}

// The description is HTML escaped once more for XML, entities included.
export const readDescription = (item: string): string | undefined =>
  stripHtml(readText(item, "description") ?? "") || undefined

export const readPostedAt = (item: string): Date | undefined => {
  const postedAt = new Date(readField(item, "pubDate") ?? "")
  return Number.isNaN(postedAt.getTime()) ? undefined : postedAt
}

export const readRssItems = (xml: string, label: string): string[] => {
  if (!xml.includes("<rss")) {
    throw new Error(`${label} response has an unexpected shape`)
  }

  return xml.split("<item>").slice(1)
}

type RssFeedsOptions = {
  sourceName: string
  label: string
  feeds: readonly string[]
  feedUrl: (feed: string) => string
  parse: (xml: string) => NormalizedJob[]
  fetch: typeof fetch
}

export const fetchRssFeeds = async ({
  sourceName,
  label,
  feeds,
  feedUrl,
  parse,
  fetch: fetchImpl,
}: RssFeedsOptions): Promise<{ jobs: NormalizedJob[]; failedBoards: BoardFailure[] }> => {
  const fetchFeed = async (feed: string): Promise<NormalizedJob[]> => {
    const response = await fetchWithRetry(feedUrl(feed), fetchImpl)

    if (!response.ok) {
      await discardResponse(response)
      throw Object.assign(new Error(`${label} request failed for ${feed}`), {
        status: response.status,
      })
    }

    return parse(await readTextResponse(response))
  }

  // One feed at a time, so the publisher never sees a burst.
  const { jobs, failedBoards } = await fetchBoards(feeds, 1, fetchFeed, { sourceName })

  return { jobs: uniqueBySourceJobId(jobs), failedBoards }
}
