import { asString } from "../as-string"
import { readGithubIssue } from "../github-issues/read-github-issue"
import type { GithubIssue } from "../github-issues/types"
import type { NormalizedJob } from "../types"
import { QUAVE_COMPANY_NAME, QUAVE_COMPANY_WEBSITE_URL, QUAVE_SOURCE_NAME } from "./constants"

const splitTitle = (rawTitle: string): { title: string } | null => {
  const index = rawTitle.toLowerCase().indexOf(" at ")
  if (index <= 0) {
    return null
  }

  const title = asString(rawTitle.slice(0, index))
  const remainder = asString(rawTitle.slice(index + 4))
  return title && remainder && /quave/i.test(remainder) ? { title } : null
}

const readSeniority = (title: string): string | undefined => {
  if (/\bsenior\b|\bsr\.?\b/i.test(title)) {
    return "senior"
  }

  return /\b(tech lead|lead|expert|staff|principal)\b/i.test(title) ? "staff" : undefined
}

export const normalizeQuaveIssue = (issue: GithubIssue): NormalizedJob | null => {
  const fields = readGithubIssue(issue)
  const parts = fields && splitTitle(fields.title)
  if (!parts) {
    return null
  }

  return {
    ...fields,
    source: QUAVE_SOURCE_NAME,
    company: {
      name: QUAVE_COMPANY_NAME,
      websiteUrl: QUAVE_COMPANY_WEBSITE_URL,
    },
    title: parts.title,
    location: "Remote",
    remotePolicy: "remote",
    technologies: [],
    seniority: readSeniority(parts.title),
  }
}
