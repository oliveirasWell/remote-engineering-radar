import type { NormalizedJob } from "../types"
import { parseRssFeed, readText } from "../rss"
import { REALWORKFROMANYWHERE_SOURCE_NAME } from "./constants"

const COMPANY_SEPARATOR = " at "

const readListing = (item: string) => {
  const heading = readText(item, "title")
  const separator = heading.lastIndexOf(COMPANY_SEPARATOR)

  return {
    company: { name: heading.slice(separator + COMPANY_SEPARATOR.length).trim() },
    title: heading.slice(0, Math.max(separator, 0)).trim(),
    location: "Remote",
    countries: [],
  }
}

export const parseRealWorkFromAnywhereFeed = (xml: string): NormalizedJob[] =>
  parseRssFeed(xml, REALWORKFROMANYWHERE_SOURCE_NAME, readListing)
