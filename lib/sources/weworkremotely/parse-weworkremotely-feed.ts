import type { NormalizedJob } from "../types"
import { readDescription, readPostedAt, readRssItems, readText } from "../rss"
import { isSafeExternalUrl } from "../../urls/external-url"
import {
  WEWORKREMOTELY_ANYWHERE_REGION,
  WEWORKREMOTELY_SOURCE_NAME,
  WEWORKREMOTELY_WORLDWIDE_COUNTRIES,
} from "./constants"

const splitCountryList = (list: string): string[] =>
  list
    .split(/\p{Regional_Indicator}{2}/u)
    .map((entry) =>
      entry
        .replaceAll(/\([^()]*\)/g, "")
        .trim()
        .replace(/,?( and)?$/, "")
        .trim(),
    )
    .filter(Boolean)

const readCountries = (item: string): string[] => {
  const listed = splitCountryList(readText(item, "country"))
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
  const url = readText(item, "guid")
  const [heading = "", ...rest] = readText(item, "title").split(":")
  const companyName = heading.trim()
  const title = rest.join(":").trim()

  if (!companyName || !title || !isSafeExternalUrl(url)) {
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
