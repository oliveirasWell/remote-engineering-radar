import type { NormalizedJob } from "../types"
import { stripHtml } from "../strip-html"
import { isSafeExternalUrl } from "../../urls/external-url"
import { SMARTRECRUITERS_SOURCE_NAME } from "./constants"

export type SmartRecruitersPosting = {
  id?: unknown
  name?: unknown
  releasedDate?: unknown
  company?: { identifier?: unknown; name?: unknown }
  location?: { city?: unknown; country?: unknown; remote?: unknown; hybrid?: unknown }
  active?: unknown
  applyUrl?: unknown
  postingUrl?: unknown
  jobAd?: { sections?: Record<string, { text?: unknown } | undefined> }
}

// The company blurb is left out: it repeats on every posting and would classify them all alike.
const DESCRIPTION_SECTIONS = ["jobDescription", "qualifications", "additionalInformation"]

const regionNames = new Intl.DisplayNames(["en"], { type: "region" })

const asString = (value: unknown): string | undefined =>
  typeof value === "string" ? value.trim() || undefined : undefined

/** `remote` often still names a country: it then means remote within it. */
export const isRemoteSmartRecruitersPosting = ({ location }: SmartRecruitersPosting): boolean =>
  location?.remote === true && location.hybrid !== true

export const readSmartRecruitersPostedAt = ({
  releasedDate,
}: SmartRecruitersPosting): Date | undefined => {
  const date = new Date(asString(releasedDate) ?? "")
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** The API sends lowercase ISO codes; most are not names the radar knows. */
const readCountry = (value: unknown): string | undefined => {
  const code = asString(value)
  return code && /^[a-z]{2}$/i.test(code) ? regionNames.of(code.toUpperCase()) : undefined
}

const readDescription = ({ jobAd }: SmartRecruitersPosting): string | undefined =>
  stripHtml(
    DESCRIPTION_SECTIONS.map((key) => asString(jobAd?.sections?.[key]?.text) ?? "").join(" "),
  ) || undefined

export const normalizeSmartRecruitersJob = (
  posting: SmartRecruitersPosting,
): NormalizedJob | null => {
  const id = asString(posting.id)
  const title = asString(posting.name)
  const identifier = asString(posting.company?.identifier)
  const url = asString(posting.applyUrl) ?? asString(posting.postingUrl)

  if (
    posting.active === false ||
    !isRemoteSmartRecruitersPosting(posting) ||
    !id ||
    !title ||
    !identifier ||
    !url ||
    !isSafeExternalUrl(url)
  ) {
    return null
  }

  const country = readCountry(posting.location?.country)

  return {
    source: SMARTRECRUITERS_SOURCE_NAME,
    sourceJobId: `${identifier}:${id}`,
    company: { name: asString(posting.company?.name) ?? identifier },
    title,
    url,
    location: [asString(posting.location?.city), country].filter(Boolean).join(", ") || "Remote",
    remotePolicy: "remote",
    description: readDescription(posting),
    technologies: [],
    countries: country ? [country] : [],
    postedAt: readSmartRecruitersPostedAt(posting),
  }
}
