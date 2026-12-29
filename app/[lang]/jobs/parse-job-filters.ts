import {
  JOB_REMOTE_POLICIES,
  JOB_SENIORITY_LEVELS,
  TECHNOLOGY_NAMES,
} from "@/lib/classification/constants"
import type { JobFilters } from "@/lib/report/get-jobs-page-data"
import { REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import { parseCountryFilter } from "@/lib/report/parse-country-filter"
import { parseFocusFilter } from "@/lib/report/parse-focus-filter"
import { JOB_SEARCH_MAX_LENGTH, JOBS_MAX_PAGE, JOBS_PAGE_LIMIT } from "./constants"

export type JobsSearchParams = Partial<
  Record<Exclude<keyof JobFilters, "limit">, string | string[]>
>

const MAX_SCORE = 100

const COMPANY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_COMPANY_SLUG_LENGTH = 80

const readText = (value: string | string[] | undefined): string =>
  typeof value === "string" ? value.trim() : ""

const readCompany = (value: string | string[] | undefined): string | undefined => {
  const raw = readText(value).toLowerCase()
  return raw.length <= MAX_COMPANY_SLUG_LENGTH && COMPANY_SLUG_PATTERN.test(raw) ? raw : undefined
}

const matchOption = <T extends string>(
  options: readonly T[],
  value: string | string[] | undefined,
): T | undefined => {
  const raw = readText(value).toLowerCase()
  return options.find((option) => option.toLowerCase() === raw)
}

const readMinimumScore = (value: string | string[] | undefined): number | undefined => {
  const raw = readText(value)
  const parsed = /^\d{1,3}$/.test(raw) ? Number(raw) : 0
  return parsed > 0 && parsed <= MAX_SCORE ? parsed : undefined
}

const readSearch = (value: string | string[] | undefined): string | undefined =>
  readText(value)
    .replaceAll(/[\s\p{Cc}]+/gu, " ")
    .trim()
    .slice(0, JOB_SEARCH_MAX_LENGTH)
    .trim() || undefined

const readPage = (value: string | string[] | undefined): number | undefined => {
  const raw = readText(value)
  const page = /^\d+$/.test(raw) ? Number(raw) : 1
  return page > 1 ? Math.min(page, JOBS_MAX_PAGE + 1) : undefined
}

export const parseJobFilters = (params: JobsSearchParams): JobFilters => ({
  technology: matchOption(TECHNOLOGY_NAMES, params.technology),
  seniority: matchOption(JOB_SENIORITY_LEVELS, params.seniority),
  remote: matchOption(
    JOB_REMOTE_POLICIES.filter((policy) => policy !== REMOTE_POLICY_REMOTE),
    params.remote,
  ),
  country: parseCountryFilter(params.country),
  focus: parseFocusFilter(params.focus),
  company: readCompany(params.company),
  minimumScore: readMinimumScore(params.minimumScore),
  q: readSearch(params.q),
  page: readPage(params.page),
  limit: JOBS_PAGE_LIMIT,
})
