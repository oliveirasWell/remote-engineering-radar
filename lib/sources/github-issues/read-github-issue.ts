import { asString } from "../as-string"
import type { GithubIssue } from "./types"

const readPostedAt = (value: unknown): Date | undefined => {
  const date = new Date(asString(value) ?? Number.NaN)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export const readGithubIssue = (issue: GithubIssue) => {
  const sourceJobId = Number.isFinite(issue.number) ? String(issue.number) : undefined
  const title = asString(issue.title)
  const url = asString(issue.html_url)
  if (issue.pull_request || !sourceJobId || !title || !url) {
    return null
  }

  return {
    sourceJobId,
    title,
    url,
    description: asString(issue.body),
    postedAt: readPostedAt(issue.created_at),
  }
}
