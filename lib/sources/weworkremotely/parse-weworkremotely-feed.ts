import type { NormalizedJob } from "../types"
import { stripHtml } from "../strip-html"
import { isSafeExternalUrl } from "../../urls/external-url"
import {
  WEWORKREMOTELY_ANYWHERE_REGION,
  WEWORKREMOTELY_SOURCE_NAME,
  WEWORKREMOTELY_WORLDWIDE_COUNTRIES,
} from "./constants"

// Feed items are flat and HTML arrives entity-escaped, so no XML parser is needed.
const readField = (item: string, tag: string): string | undefined =>
  new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(item)?.[1]?.trim() || undefined

const readText = (item: string, tag: string): string | undefined => {
  const value = readField(item, tag)
  return value ? stripHtml(value) || undefined : undefined
}

// The description is HTML escaped once more for XML, entities included.
const readDescription = (item: string): string | undefined =>
  stripHtml(readText(item, "description") ?? "") || undefined

const readPostedAt = (item: string): Date | undefined => {
  const postedAt = new Date(readField(item, "pubDate") ?? "")
  return Number.isNaN(postedAt.getTime()) ? undefined : postedAt
}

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

export const parseWeWorkRemotelyFeed = (xml: string): NormalizedJob[] => {
  if (!xml.includes("<rss")) {
    throw new Error("We Work Remotely response has an unexpected shape")
  }

  return xml
    .split("<item>")
    .slice(1)
    .flatMap((item) => normalizeItem(item) ?? [])
}
