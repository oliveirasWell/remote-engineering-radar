import { mapWithConcurrency } from "@/lib/concurrency/map-with-concurrency"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import type { JobSource, NormalizedJob } from "../types"
import { fetchBoards } from "../fetch-boards"
import { withRawBoard } from "../raw-fetch-context"
import { discardResponse, fetchWithRetry, readJsonResponse } from "../fetch-json"
import {
  SMARTRECRUITERS_API_BASE_URL,
  SMARTRECRUITERS_COMPANIES,
  SMARTRECRUITERS_DETAIL_CONCURRENCY,
  SMARTRECRUITERS_MAX_PAGES,
  SMARTRECRUITERS_PAGE_SIZE,
  SMARTRECRUITERS_SOURCE_NAME,
} from "./constants"
import {
  isRemoteSmartRecruitersPosting,
  normalizeSmartRecruitersJob,
  readSmartRecruitersPostedAt,
  type SmartRecruitersPosting,
} from "./normalize-smartrecruiters-job"

export type SmartRecruitersAdapterOptions = {
  companies?: readonly string[]
  logFailures?: boolean
  fetch?: typeof fetch
}

type PostingsPage = { totalFound: number; content: SmartRecruitersPosting[] }

const fetchJson = async (url: string, fetchImpl: typeof fetch): Promise<unknown> => {
  const response = await fetchWithRetry(url, fetchImpl)

  if (!response.ok) {
    await discardResponse(response)
    throw Object.assign(new Error(`SmartRecruiters request failed: ${response.status}`), {
      status: response.status,
    })
  }

  return readJsonResponse<unknown>(response)
}

const isPostingsPage = (value: unknown): value is PostingsPage =>
  Boolean(value) &&
  typeof value === "object" &&
  Number.isFinite((value as PostingsPage).totalFound) &&
  Array.isArray((value as PostingsPage).content)

const fetchPostings = async (
  companyUrl: string,
  fetchImpl: typeof fetch,
  offset = 0,
  pageCount = 0,
): Promise<SmartRecruitersPosting[]> => {
  if (pageCount === SMARTRECRUITERS_MAX_PAGES) {
    throw new Error("SmartRecruiters pagination limit reached")
  }

  const page = await fetchJson(
    `${companyUrl}?limit=${SMARTRECRUITERS_PAGE_SIZE}&offset=${offset}`,
    fetchImpl,
  )
  if (!isPostingsPage(page)) {
    throw new Error("SmartRecruiters response has an unexpected shape")
  }

  const next = offset + page.content.length
  if (next >= page.totalFound) {
    return page.content
  }
  if (page.content.length === 0) {
    throw new Error("SmartRecruiters pagination ended before advertised total")
  }

  return [...page.content, ...(await fetchPostings(companyUrl, fetchImpl, next, pageCount + 1))]
}

/** The list has no description, so only postings ingest could keep cost a detail request. */
const isCandidate = (posting: SmartRecruitersPosting): boolean => {
  const postedAt = readSmartRecruitersPostedAt(posting)
  return (
    isRemoteSmartRecruitersPosting(posting) &&
    (!postedAt || Date.now() - postedAt.getTime() <= JOB_MAX_AGE_MS)
  )
}

const fetchCompanyJobs = async (
  company: string,
  fetchImpl: typeof fetch,
): Promise<NormalizedJob[]> => {
  const companyUrl = `${SMARTRECRUITERS_API_BASE_URL}/${encodeURIComponent(company)}/postings`
  const postings = await fetchPostings(companyUrl, fetchImpl)
  const details = await mapWithConcurrency(
    postings.filter(isCandidate),
    SMARTRECRUITERS_DETAIL_CONCURRENCY,
    (posting) => fetchJson(`${companyUrl}/${encodeURIComponent(String(posting.id))}`, fetchImpl),
  )

  return details.flatMap(
    (detail) => normalizeSmartRecruitersJob(detail as SmartRecruitersPosting) ?? [],
  )
}

export const createSmartRecruitersAdapter = (
  options: SmartRecruitersAdapterOptions = {},
): JobSource => {
  const fetchImpl = options.fetch ?? fetch

  return {
    name: SMARTRECRUITERS_SOURCE_NAME,
    fetchJobs: async () => {
      // One company at a time, so the detail concurrency is the whole request load.
      const { jobs, complete, failedBoards } = await fetchBoards(
        options.companies ?? SMARTRECRUITERS_COMPANIES,
        1,
        (company) => withRawBoard(company, () => fetchCompanyJobs(company, fetchImpl)),
        { sourceName: SMARTRECRUITERS_SOURCE_NAME, logFailures: options.logFailures },
      )

      return {
        jobs,
        complete,
        ...(failedBoards.length > 0 ? { failedBoards } : {}),
      }
    },
  }
}
