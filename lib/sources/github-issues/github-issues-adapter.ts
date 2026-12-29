import type { JobSource, NormalizedJob } from "../types"
import { discardResponse, fetchWithRetry, readJsonResponse } from "../fetch-json"
import {
  GITHUB_ISSUES_MAX_PAGES,
  GITHUB_ISSUES_PER_PAGE,
  GITHUB_REQUEST_HEADERS,
} from "./constants"
import type { GithubIssue } from "./types"

export type GithubIssuesAdapterOptions = {
  fetch?: typeof fetch
  perPage?: number
  token?: string
}

const isIssue = (value: unknown): value is GithubIssue =>
  Boolean(value) && typeof value === "object"

export const createGithubIssuesAdapter = ({
  name,
  repository,
  normalize,
  fetch: fetchImpl = globalThis.fetch,
  perPage = GITHUB_ISSUES_PER_PAGE,
  token,
}: GithubIssuesAdapterOptions & {
  name: string
  repository: string
  normalize: (issue: GithubIssue) => NormalizedJob | null
}): JobSource => {
  const headers = new Headers(GITHUB_REQUEST_HEADERS)
  const bearer = token?.trim()
  if (bearer) {
    headers.set("Authorization", `Bearer ${bearer}`)
  }

  const fetchPage = async (page: number): Promise<unknown[]> => {
    const url = new URL(`https://api.github.com/repos/${repository}/issues`)
    url.searchParams.set("state", "open")
    url.searchParams.set("per_page", String(perPage))
    url.searchParams.set("page", String(page))

    const response = await fetchWithRetry(new Request(url, { headers }), fetchImpl)
    if (!response.ok) {
      await discardResponse(response)
      throw new Error(`${name} request failed (page ${page}): ${response.status}`)
    }

    const payload = await readJsonResponse<unknown>(response)
    if (!Array.isArray(payload)) {
      throw new Error(`${name} response has an unexpected shape (page ${page})`)
    }

    return payload
  }

  const fetchFrom = async (page: number): Promise<NormalizedJob[]> => {
    if (page > GITHUB_ISSUES_MAX_PAGES) {
      throw new Error(`${name} pagination limit reached`)
    }

    const records = await fetchPage(page)
    const jobs = records.filter(isIssue).flatMap((record) => normalize(record) ?? [])

    return records.length < perPage ? jobs : [...jobs, ...(await fetchFrom(page + 1))]
  }

  return {
    name,
    fetchJobs: async () => ({ jobs: await fetchFrom(1), complete: true }),
  }
}
