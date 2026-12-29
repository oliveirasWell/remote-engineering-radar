import type { NormalizedJob } from "../types"
import { readDescription, readPostedAt, readRssItems, readText } from "../rss"
import { isSafeExternalUrl } from "../../urls/external-url"
import {
  WEWORKREMOTELY_ANYWHERE_REGION,
  WEWORKREMOTELY_SOURCE_NAME,
  WEWORKREMOTELY_WORLDWIDE_COUNTRIES,
} from "./constants"

/**
 * Flags separate the entries: names themselves contain "and" ("Bosnia and
 * Herzegovina"), so the English list punctuation cannot.
 */
const splitCountryList = (list: string): string[] =>
  list
    .split(/\p{Regional_Indicator}{2}/u)
    .map((entry) =>
      entry
        .replaceAll(/\([^()]*\)/g, "")
        .trim()
        .replace(/ and$/, "")
        .replace(/,$/, "")
        .trim(),
    )
    .filter(Boolean)

/**
 * A listed country is the real restriction, even under an "Anywhere" region.
 * With neither, the reach is unknown rather than worldwide.
 */
const readCountries = (item: string): string[] => {
  const listed = splitCountryList(readText(item, "country") ?? "")
  if (listed.length > 0) {
    return listed
  }

  const region = readText(item, "region")
  if (!region) {
    return []
  }
  return region === WEWORKREMOTELY_ANYWHERE_REGION
    ? WEWORKREMOTELY_WORLDWIDE_COUNTRIES
    : [region.replace(/ Only$/, "")]
}

const normalizeItem = (item: string): NormalizedJob | null => {
  // The guid is the job page without tracking parameters.
  const url = readText(item, "guid")
  const heading = readText(item, "title") ?? ""
  const colon = heading.indexOf(":")
  const companyName = heading.slice(0, Math.max(colon, 0)).trim()
  const title = heading.slice(colon + 1).trim()

  if (!url || !companyName || !title || !isSafeExternalUrl(url)) {
    return null
  }

  const countries = readCountries(item)
  const restrictions = countries.filter(
    (country) => !WEWORKREMOTELY_WORLDWIDE_COUNTRIES.includes(country),
  )

  return {
    source: WEWORKREMOTELY_SOURCE_NAME,
    sourceJobId: url,
    company: { name: companyName },
    title,
    url,
    location: restrictions.join(", ") || "Remote",
    remotePolicy: "remote",
    description: readDescription(item),
    technologies: [],
    countries,
    postedAt: readPostedAt(item),
  }
}

export const parseWeWorkRemotelyFeed = (xml: string): NormalizedJob[] =>
  readRssItems(xml, "We Work Remotely").flatMap((item) => normalizeItem(item) ?? [])
