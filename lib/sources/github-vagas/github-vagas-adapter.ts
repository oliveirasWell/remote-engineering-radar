import type { JobSource, NormalizedJob } from "../types"
import { discardResponse, fetchWithRetry, readJsonResponse } from "../fetch-json"
import {
  GITHUB_VAGAS_ISSUES_PER_PAGE,
  GITHUB_VAGAS_MAX_PAGES,
  GITHUB_VAGAS_REQUEST_HEADERS,
  FRONTENDBR_SOURCE_NAME,
  type GithubVagasSourceName,
} from "./constants"
import { normalizeGithubVagasIssue, type GithubVagasIssue } from "./normalize-github-vagas-issue"

export type GithubVagasAdapterOptions = {
  source?: GithubVagasSourceName
  fetch?: typeof fetch
  perPage?: number
  token?: string
}

const isIssue = (value: unknown): value is GithubVagasIssue =>
  Boolean(value) && typeof value === "object"

/**
 * Only open issues are requested: the repository closes an issue once the
 * vacancy is filled, so an exhaustive fetch can retire missing jobs.
 */
const buildIssuesRequest = (
  source: GithubVagasSourceName,
  page: number,
  perPage: number,
  headers: Headers,
): Request => {
  const url = new URL(`https://api.github.com/repos/${source}/vagas/issues`)
  url.searchParams.set("state", "open")
  url.searchParams.set("per_page", String(perPage))
  url.searchParams.set("page", String(page))

  return new Request(url, { headers })
}

const fetchIssuesPage = async (
  source: GithubVagasSourceName,
  page: number,
  perPage: number,
  fetchImpl: typeof fetch,
  headers: Headers,
): Promise<unknown[]> => {
  const response = await fetchWithRetry(
    buildIssuesRequest(source, page, perPage, headers),
    fetchImpl,
  )

  if (!response.ok) {
    await discardResponse(response)
    throw new Error(`${source} request failed (page ${page}): ${response.status}`)
  }

  const payload = await readJsonResponse<unknown>(response)
  if (!Array.isArray(payload)) {
    throw new Error(`${source} response has an unexpected shape (page ${page})`)
  }

  return payload
}

export const createGithubVagasAdapter = (options: GithubVagasAdapterOptions = {}): JobSource => {
  const source = options.source ?? FRONTENDBR_SOURCE_NAME
  const fetchImpl = options.fetch ?? fetch
  const perPage = options.perPage ?? GITHUB_VAGAS_ISSUES_PER_PAGE
  const headers = new Headers(GITHUB_VAGAS_REQUEST_HEADERS)
  const token = options.token?.trim()
  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  const fetchFrom = async (page: number): Promise<NormalizedJob[]> => {
    if (page > GITHUB_VAGAS_MAX_PAGES) {
      throw new Error(`${source} pagination limit reached`)
    }

    const records = await fetchIssuesPage(source, page, perPage, fetchImpl, headers)
    const jobs = records
      .filter(isIssue)
      .flatMap((record) => normalizeGithubVagasIssue(record, source) ?? [])

    return records.length < perPage ? jobs : [...jobs, ...(await fetchFrom(page + 1))]
  }

  return {
    name: source,
    fetchJobs: async () => ({ jobs: await fetchFrom(1), complete: true }),
  }
}
