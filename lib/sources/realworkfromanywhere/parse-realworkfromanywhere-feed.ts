import type { NormalizedJob } from "../types"
import { readDescription, readPostedAt, readRssItems, readText } from "../rss"
import { isSafeExternalUrl } from "../../urls/external-url"
import { REALWORKFROMANYWHERE_SOURCE_NAME } from "./constants"

const COMPANY_SEPARATOR = " at "

const normalizeItem = (item: string): NormalizedJob | null => {
  // Attribution terms require linking the job page exactly as the feed gives it.
  const url = readText(item, "guid")
  const heading = readText(item, "title") ?? ""
  // Titles may contain "at" themselves; the company always comes last.
  const separator = heading.lastIndexOf(COMPANY_SEPARATOR)
  const title = heading.slice(0, Math.max(separator, 0)).trim()
  const companyName = heading.slice(separator + COMPANY_SEPARATOR.length).trim()

  if (!url || !title || !companyName || !isSafeExternalUrl(url)) {
    return null
  }

  return {
    source: REALWORKFROMANYWHERE_SOURCE_NAME,
    sourceJobId: url,
    company: { name: companyName },
    title,
    url,
    location: "Remote",
    remotePolicy: "remote",
    description: readDescription(item),
    technologies: [],
    // The feeds carry no location field, so the reach is unknown rather than worldwide.
    countries: [],
    postedAt: readPostedAt(item),
  }
}

export const parseRealWorkFromAnywhereFeed = (xml: string): NormalizedJob[] =>
  readRssItems(xml, "Real Work From Anywhere").flatMap((item) => normalizeItem(item) ?? [])
