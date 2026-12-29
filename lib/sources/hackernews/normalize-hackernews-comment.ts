import { classifyJob, isListedJob } from "../../classification/classify-job"
import { stripHtml } from "../strip-html"
import type { NormalizedJob } from "../types"
import { HACKER_NEWS_SOURCE_NAME, HN_MAX_ROLE_SEGMENT_LENGTH } from "./constants"

export type HackerNewsComment = {
  objectID?: unknown
  comment_text?: unknown
  parent_id?: unknown
  created_at?: unknown
  story_id?: unknown
}

const asString = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

const decodeHnEntities = (value: string): string =>
  value
    .replaceAll("&#x2F;", "/")
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")

const extractUrl = (html: string): string | undefined => {
  const hrefMatch = html.match(/href="(https?:\/\/[^"]+)"/i)
  if (hrefMatch?.[1]) {
    return hrefMatch[1]
  }

  const plainMatch = html.match(/https?:\/\/[^\s<]+/i)
  return plainMatch?.[0]?.replace(/[),.;]+$/, "")
}

const detectRemotePolicy = (header: string, body: string): string | undefined => {
  const haystack = `${header} ${body}`.toLowerCase()
  if (/\bremote\b/.test(haystack)) {
    return "remote"
  }
  if (/\bonsite\b|\bon-site\b/.test(haystack)) {
    return "onsite"
  }
  return /\bhybrid\b/.test(haystack) ? "hybrid" : undefined
}

const readPostedAt = (value: unknown): Date | undefined => {
  const raw = asString(value)
  if (!raw) {
    return undefined
  }
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * HN hiring posts typically start with:
 * Company | Role | Location | REMOTE | ...
 */
export const normalizeHackerNewsComment = (comment: HackerNewsComment): NormalizedJob | null => {
  const sourceJobId = asString(comment.objectID)
  const rawHtml = asString(comment.comment_text)
  if (!sourceJobId || !rawHtml) {
    return null
  }

  const decodedHtml = decodeHnEntities(rawHtml)
  const plain = stripHtml(decodedHtml)
  if (!plain) {
    return null
  }

  // A notice such as "UPDATE: ..." can sit above the header.
  const paragraphs = decodedHtml.split(/<p>/i)
  const header =
    stripHtml(paragraphs.find((paragraph) => paragraph.includes("|")) ?? paragraphs[0]!)
      .split(/\s{2,}|\n/)[0]
      ?.trim() ?? plain
  const segments = header
    .split("|")
    .map((segment) => segment.trim())
    .filter(Boolean)

  if (segments.length < 2) {
    return null
  }

  const companyName = segments[0]
  // Posters often put a location or a link second, so prefer the segment that names a role.
  // The last segment often runs on into the body, so only a short one can be a role.
  const title =
    segments
      .slice(1)
      .find(
        (segment) =>
          segment.length <= HN_MAX_ROLE_SEGMENT_LENGTH &&
          isListedJob(classifyJob({ title: segment })),
      ) ?? segments[1]
  const location = segments.slice(1).find((segment) => {
    const lower = segment.toLowerCase()
    return (
      segment !== title &&
      !lower.startsWith("$") &&
      !lower.includes("full-time") &&
      !lower.includes("visa")
    )
  })

  if (!companyName || !title) {
    return null
  }

  const url = extractUrl(decodedHtml) ?? `https://news.ycombinator.com/item?id=${sourceJobId}`

  return {
    source: HACKER_NEWS_SOURCE_NAME,
    sourceJobId,
    company: {
      name: companyName,
    },
    title,
    url,
    location,
    remotePolicy: detectRemotePolicy(header, plain),
    description: plain,
    technologies: [],
    postedAt: readPostedAt(comment.created_at),
  }
}
