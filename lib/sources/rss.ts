import { isSafeExternalUrl } from "../urls/external-url"
import { fetchBoards } from "./fetch-boards"
import { discardResponse, fetchWithRetry, readTextResponse } from "./fetch-json"
import { stripHtml } from "./strip-html"
import type { BoardFailure, NormalizedJob } from "./types"
import { uniqueBySourceJobId } from "./unique-by-source-job-id"

export const readText = (item: string, tag: string): string =>
  stripHtml(
    new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`).exec(item)?.[1] ?? "",
  )

const readPostedAt = (item: string): Date | undefined => {
  const postedAt = new Date(readText(item, "pubDate"))
  return Number.isNaN(postedAt.getTime()) ? undefined : postedAt
}

type RssListing = Pick<NormalizedJob, "company" | "title" | "location" | "countries">

export const parseRssFeed = (
  xml: string,
  source: string,
  readListing: (item: string) => RssListing,
): NormalizedJob[] => {
  if (!xml.includes("<rss")) {
    throw new Error(`${source} response has an unexpected shape`)
  }

  return xml
    .split("<item>")
    .slice(1)
    .flatMap((item) => {
      const url = readText(item, "guid")
      const listing = readListing(item)

      if (!listing.company.name || !listing.title || !isSafeExternalUrl(url)) {
        return []
      }

      return {
        ...listing,
        source,
        sourceJobId: url,
        url,
        remotePolicy: "remote" as const,
        description: stripHtml(readText(item, "description")) || undefined,
        technologies: [],
        postedAt: readPostedAt(item),
      }
    })
}

type RssFeedsOptions = {
  source: string
  feeds: readonly string[]
  feedUrl?: (feed: string) => string
  parse: (xml: string) => NormalizedJob[]
  fetch?: typeof fetch
}

export const fetchRssFeeds = async ({
  source,
  feeds,
  feedUrl = (feed) => feed,
  parse,
  fetch: fetchImpl = fetch,
}: RssFeedsOptions): Promise<{
  jobs: NormalizedJob[]
  complete: false
  failedBoards?: BoardFailure[]
}> => {
  const fetchFeed = async (feed: string): Promise<NormalizedJob[]> => {
    const response = await fetchWithRetry(feedUrl(feed), fetchImpl)

    if (!response.ok) {
      await discardResponse(response)
      throw Object.assign(new Error(`${source} request failed for ${feed}`), {
        status: response.status,
      })
    }

    return parse(await readTextResponse(response))
  }

  const { jobs, failedBoards } = await fetchBoards(feeds, 1, fetchFeed, { sourceName: source })

  return {
    jobs: uniqueBySourceJobId(jobs),
    complete: false,
    ...(failedBoards.length > 0 ? { failedBoards } : {}),
  }
}
