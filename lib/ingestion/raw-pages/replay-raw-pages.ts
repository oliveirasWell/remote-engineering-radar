import type { NormalizedJob } from "@/lib/sources/types"
import { uniqueBySourceJobId } from "@/lib/sources/unique-by-source-job-id"
import { ASHBY_SOURCE_NAME } from "@/lib/sources/ashby/constants"
import { normalizeAshbyJob, type AshbyJobRecord } from "@/lib/sources/ashby/normalize-ashby-job"
import { GITHUB_VAGAS_SOURCE_NAMES } from "@/lib/sources/github-vagas/constants"
import {
  normalizeGithubVagasIssue,
  type GithubVagasIssue,
} from "@/lib/sources/github-vagas/normalize-github-vagas-issue"
import { GETONBRD_SOURCE_NAME } from "@/lib/sources/getonbrd/constants"
import {
  normalizeGetOnBrdJob,
  type GetOnBrdJobRecord,
} from "@/lib/sources/getonbrd/normalize-getonbrd-job"
import { GREENHOUSE_SOURCE_NAME } from "@/lib/sources/greenhouse/constants"
import {
  normalizeGreenhouseJob,
  type GreenhouseJobRecord,
} from "@/lib/sources/greenhouse/normalize-greenhouse-job"
import { HACKER_NEWS_SOURCE_NAME } from "@/lib/sources/hackernews/constants"
import {
  normalizeHackerNewsComment,
  type HackerNewsComment,
} from "@/lib/sources/hackernews/normalize-hackernews-comment"
import { HIMALAYAS_SEARCH_API_URL, HIMALAYAS_SOURCE_NAME } from "@/lib/sources/himalayas/constants"
import { isSearchLaneJob } from "@/lib/sources/himalayas/is-search-lane-job"
import {
  normalizeHimalayasJob,
  type HimalayasJobRecord,
} from "@/lib/sources/himalayas/normalize-himalayas-job"
import { JOBICY_SOURCE_NAME } from "@/lib/sources/jobicy/constants"
import { normalizeJobicyJob, type JobicyJobRecord } from "@/lib/sources/jobicy/normalize-jobicy-job"
import { JOOBLE_SOURCE_NAME } from "@/lib/sources/jooble/constants"
import { normalizeJoobleJob, type JoobleJobRecord } from "@/lib/sources/jooble/normalize-jooble-job"
import { LEVER_SOURCE_NAME } from "@/lib/sources/lever/constants"
import { normalizeLeverJob, type LeverJobRecord } from "@/lib/sources/lever/normalize-lever-job"
import { QUAVE_SOURCE_NAME } from "@/lib/sources/quave/constants"
import { normalizeQuaveIssue, type QuaveIssue } from "@/lib/sources/quave/normalize-quave-issue"
import { REALWORKFROMANYWHERE_SOURCE_NAME } from "@/lib/sources/realworkfromanywhere/constants"
import { parseRealWorkFromAnywhereFeed } from "@/lib/sources/realworkfromanywhere/parse-realworkfromanywhere-feed"
import { SMARTRECRUITERS_SOURCE_NAME } from "@/lib/sources/smartrecruiters/constants"
import {
  normalizeSmartRecruitersJob,
  type SmartRecruitersPosting,
} from "@/lib/sources/smartrecruiters/normalize-smartrecruiters-job"
import { WEWORKREMOTELY_SOURCE_NAME } from "@/lib/sources/weworkremotely/constants"
import { parseWeWorkRemotelyFeed } from "@/lib/sources/weworkremotely/parse-weworkremotely-feed"
import { YCOMBINATOR_SOURCE_NAME } from "@/lib/sources/ycombinator/constants"
import { parseYCombinatorListingHtml } from "@/lib/sources/ycombinator/ycombinator-adapter"
import { normalizeYCombinatorJob } from "@/lib/sources/ycombinator/normalize-ycombinator-job"

export const REPLAY_UNEXPECTED_SHAPE = "unexpected shape"
export const REPLAY_MISSING_BOARD = "missing board"

export const replayHttpError = (status: number): string => `HTTP ${status}`

export const replayUnsupportedSource = (source: string): string => `unsupported source ${source}`

export type ReplayPage = {
  source: string
  board: string | null
  url: string
  httpStatus: number
  body: unknown
}

export type ReplayFailure = {
  url: string
  error: string
}

export type ReplayResult = {
  pages: number
  failures: ReplayFailure[]
  jobs: NormalizedJob[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

const recordsAt = (body: unknown, key: string): unknown[] => {
  if (!isObject(body) || !Array.isArray(body[key])) {
    throw new Error(REPLAY_UNEXPECTED_SHAPE)
  }
  return body[key]
}

const arrayBody = (body: unknown): unknown[] => {
  if (!Array.isArray(body)) {
    throw new Error(REPLAY_UNEXPECTED_SHAPE)
  }
  return body
}

const requireBoard = (page: ReplayPage): string => {
  if (!page.board) {
    throw new Error(REPLAY_MISSING_BOARD)
  }
  return page.board
}

const textBody = (body: unknown): string => {
  if (!isObject(body) || typeof body.text !== "string") {
    throw new Error(REPLAY_UNEXPECTED_SHAPE)
  }
  return body.text
}

const objects = (records: readonly unknown[]): Record<string, unknown>[] => records.filter(isObject)

const jobsFrom = <RecordType extends Record<string, unknown>>(
  records: readonly unknown[],
  normalize: (record: RecordType) => NormalizedJob | null,
): NormalizedJob[] => objects(records).flatMap((record) => normalize(record as RecordType) ?? [])

type PageReplay = (page: ReplayPage) => NormalizedJob[]

const replayers: Record<string, PageReplay> = {
  [GREENHOUSE_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "jobs"), (record: GreenhouseJobRecord) =>
      normalizeGreenhouseJob(record, requireBoard(page)),
    ),
  [ASHBY_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "jobs"), (record: AshbyJobRecord) =>
      normalizeAshbyJob(record, requireBoard(page)),
    ),
  [LEVER_SOURCE_NAME]: (page) =>
    jobsFrom(arrayBody(page.body), (record: LeverJobRecord) =>
      normalizeLeverJob(record, requireBoard(page)),
    ),
  // List pages carry no description; only the detail pages hold jobs.
  [SMARTRECRUITERS_SOURCE_NAME]: (page) =>
    isObject(page.body) && "content" in page.body
      ? []
      : jobsFrom([page.body], (record: SmartRecruitersPosting & Record<string, unknown>) =>
          normalizeSmartRecruitersJob(record),
        ),
  [HIMALAYAS_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "jobs"), (record: HimalayasJobRecord) =>
      normalizeHimalayasJob(record),
    ).filter((job) => !page.url.startsWith(HIMALAYAS_SEARCH_API_URL) || isSearchLaneJob(job)),
  [JOBICY_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "jobs"), (record: JobicyJobRecord) => normalizeJobicyJob(record)),
  [JOOBLE_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "jobs"), (record: JoobleJobRecord) => normalizeJoobleJob(record)),
  [GETONBRD_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "data"), (record: GetOnBrdJobRecord) =>
      normalizeGetOnBrdJob(record),
    ),
  [HACKER_NEWS_SOURCE_NAME]: (page) =>
    jobsFrom(recordsAt(page.body, "hits"), (record: HackerNewsComment) =>
      normalizeHackerNewsComment(record),
    ),
  ...Object.fromEntries(
    GITHUB_VAGAS_SOURCE_NAMES.map((source): [string, PageReplay] => [
      source,
      (page) =>
        jobsFrom(arrayBody(page.body), (record: GithubVagasIssue) =>
          normalizeGithubVagasIssue(record, source),
        ),
    ]),
  ),
  [QUAVE_SOURCE_NAME]: (page) =>
    jobsFrom(arrayBody(page.body), (record: QuaveIssue) => normalizeQuaveIssue(record)),
  [WEWORKREMOTELY_SOURCE_NAME]: (page) => parseWeWorkRemotelyFeed(textBody(page.body)),
  [REALWORKFROMANYWHERE_SOURCE_NAME]: (page) => parseRealWorkFromAnywhereFeed(textBody(page.body)),
  [YCOMBINATOR_SOURCE_NAME]: (page) =>
    parseYCombinatorListingHtml(textBody(page.body)).flatMap(
      (record) => normalizeYCombinatorJob(record) ?? [],
    ),
}

const replayPage = (page: ReplayPage): { jobs: NormalizedJob[]; error?: string } => {
  if (page.httpStatus < 200 || page.httpStatus >= 300) {
    return { jobs: [], error: replayHttpError(page.httpStatus) }
  }
  const replay = replayers[page.source]
  if (!replay) {
    return { jobs: [], error: replayUnsupportedSource(page.source) }
  }
  try {
    return { jobs: replay(page) }
  } catch (error) {
    return {
      jobs: [],
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/** Dry-run: current normalizers only. Nothing is written. */
export const replayRawPages = (pages: readonly ReplayPage[]): ReplayResult => {
  const replayed = pages.map((page) => ({
    url: page.url,
    ...replayPage(page),
  }))
  return {
    pages: pages.length,
    failures: replayed.flatMap((page) =>
      page.error ? [{ url: page.url, error: page.error }] : [],
    ),
    jobs: uniqueBySourceJobId(replayed.flatMap((page) => page.jobs)),
  }
}
