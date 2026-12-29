import { pathToFileURL } from "node:url"
import * as Sentry from "@sentry/node"
import { createDb, disconnectDb } from "../lib/db/client"
import { createAtsBoardsRepository } from "../lib/db/repositories/ats-boards-repository"
import {
  INGEST_BOARD_CONCURRENCY,
  INGEST_BOARD_CONCURRENCY_ENV,
  INGEST_SOURCE_CONCURRENCY,
  INGEST_SOURCE_CONCURRENCY_ENV,
  readConcurrencyLimit,
} from "../lib/concurrency/constants"
import {
  INGEST_CLEANUP_DRY_RUN_ENV,
  INGESTION_TRANSACTION_TIMEOUT_MS,
} from "../lib/ingestion/constants"
import { readKeepRawPages, readRawRetentionDays } from "../lib/ingestion/raw-pages/constants"
import { runIngestion, type IngestionResult } from "../lib/ingestion/run-ingestion"
import { purgeNeverConfirmedSignUps } from "../lib/newsletter/purge-never-confirmed-sign-ups/purge-never-confirmed-sign-ups"
import { saveWeeklySnapshots } from "../lib/report/save-weekly-snapshots"
import { createAshbyAdapter } from "../lib/sources/ashby/ashby-adapter"
import { ASHBY_BOARD_NAMES, ASHBY_SEED_COMPANY_NAMES } from "../lib/sources/ashby/constants"
import { buildFetchSet, type FetchBoard } from "../lib/sources/board-discovery/build-fetch-set"
import { GITHUB_VAGAS_SOURCE_NAMES } from "../lib/sources/github-vagas/constants"
import { createGithubVagasAdapter } from "../lib/sources/github-vagas/github-vagas-adapter"
import { createGetOnBrdAdapter } from "../lib/sources/getonbrd/getonbrd-adapter"
import { createGreenhouseAdapter } from "../lib/sources/greenhouse/greenhouse-adapter"
import {
  GREENHOUSE_BOARD_TOKENS,
  GREENHOUSE_SEED_COMPANY_NAMES,
} from "../lib/sources/greenhouse/constants"
import { createHackerNewsAdapter } from "../lib/sources/hackernews/hackernews-adapter"
import { createHimalayasAdapter } from "../lib/sources/himalayas/himalayas-adapter"
import { createJobicyAdapter } from "../lib/sources/jobicy/jobicy-adapter"
import { createJoobleAdapter } from "../lib/sources/jooble/jooble-adapter"
import { createLeverAdapter } from "../lib/sources/lever/lever-adapter"
import { LEVER_BOARD_SLUGS, LEVER_SEED_COMPANY_NAMES } from "../lib/sources/lever/constants"
import { createQuaveAdapter } from "../lib/sources/quave/quave-adapter"
import { createRealWorkFromAnywhereAdapter } from "../lib/sources/realworkfromanywhere/realworkfromanywhere-adapter"
import { createSmartRecruitersAdapter } from "../lib/sources/smartrecruiters/smartrecruiters-adapter"
import { createWeWorkRemotelyAdapter } from "../lib/sources/weworkremotely/weworkremotely-adapter"
import { createYCombinatorAdapter } from "../lib/sources/ycombinator/ycombinator-adapter"

const MAX_CONFIGURED_BOARDS = 100
export const SENTRY_FLUSH_TIMEOUT_MS = 5_000
const MAX_TOLERATED_SOURCE_FAILURES = 1
const RATE_LIMITED_ERROR = "429"

const companyNamesByBoard = (boards: FetchBoard[]): Record<string, string> =>
  Object.fromEntries(
    boards.flatMap(({ slug, companyName }) => (companyName ? [[slug, companyName]] : [])),
  )

export const initIngestSentry = (
  env: {
    SENTRY_DSN?: string
    NEXT_PUBLIC_SENTRY_DSN?: string
    NODE_ENV?: string
  } = process.env,
): boolean => {
  const dsn = env.SENTRY_DSN ?? env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) {
    return false
  }

  Sentry.init({
    dsn,
    environment: env.NODE_ENV,
    tracesSampleRate: 0,
  })
  return true
}

export const reportIngestCrash = (
  error: unknown,
  captureException: typeof Sentry.captureException = Sentry.captureException,
): void => {
  captureException(error, {
    level: "fatal",
    tags: { job: "ingest" },
    fingerprint: ["ingest-fatal"],
  })
}

export const reportIngestionSourceFailures = (
  failed: Array<{ name: string; error: string; board?: string }>,
  captureException: typeof Sentry.captureException = Sentry.captureException,
): void => {
  failed.forEach((source) => {
    captureException(
      new Error(
        `Source ${source.name}${source.board ? ` board ${source.board}` : ""} failed: ${source.error}`,
      ),
      {
        tags: { job: "ingest", source: source.name },
        // A rate limit hits many boards at once and is one problem.
        fingerprint:
          source.error === RATE_LIMITED_ERROR
            ? ["ingest-rate-limited", source.name]
            : ["ingest-source-failure", source.name, ...(source.board ? [source.board] : [])],
      },
    )
  })
}

// GitHub Actions ends an annotation at the first raw line break.
const escapeAnnotation = (message: string): string =>
  message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")

const ingestFailureReason = (
  failedSources: readonly { name: string }[],
  persistedJobs: number,
): string | undefined => {
  if (failedSources.length > MAX_TOLERATED_SOURCE_FAILURES) {
    return `${failedSources.length} sources failed: ${failedSources.map(({ name }) => name).join(", ")}`
  }
  return persistedJobs === 0 ? "No jobs were ingested" : undefined
}

export const finishIngest = (result: IngestionResult): void => {
  const failedSources = result.sources.flatMap((source) =>
    source.error === undefined ? [] : [{ name: source.name, error: source.error }],
  )
  const failedBoards = result.sources.flatMap((source) =>
    (source.failedBoards ?? []).map((failure) => ({
      name: source.name,
      board: failure.board,
      error: String(failure.status ?? failure.error),
    })),
  )
  const failed = [...failedSources, ...failedBoards]
  if (failed.length > 0) {
    reportIngestionSourceFailures(failed)
  }
  failedSources.forEach(({ name, error }) =>
    console.log(
      `::warning title=Ingest source degraded::${escapeAnnotation(`${name} failed: ${error}`)}`,
    ),
  )

  const failureReason = ingestFailureReason(failedSources, result.persistedJobs)
  if (failureReason !== undefined) {
    console.log(`::error title=Ingest failed::${escapeAnnotation(failureReason)}`)
    process.exitCode = 1
  }
}

// pg aborts each statement at query_timeout. Request traffic keeps the 30s
// default. This job's transaction runs for up to ten minutes, and each
// statement uses that same budget.
export const createIngestionDb = () =>
  createDb(undefined, {
    queryTimeoutMs: INGESTION_TRANSACTION_TIMEOUT_MS,
  })

const main = async () => {
  const sentryEnabled = initIngestSentry()
  const db = createIngestionDb()
  try {
    const verified = await createAtsBoardsRepository(db).listVerified()
    const greenhouseBoards = buildFetchSet(
      "greenhouse",
      GREENHOUSE_BOARD_TOKENS,
      verified,
      MAX_CONFIGURED_BOARDS,
      GREENHOUSE_SEED_COMPANY_NAMES,
    )
    const ashbyBoards = buildFetchSet(
      "ashby",
      ASHBY_BOARD_NAMES,
      verified,
      MAX_CONFIGURED_BOARDS,
      ASHBY_SEED_COMPANY_NAMES,
    )
    const leverBoards = buildFetchSet(
      "lever",
      LEVER_BOARD_SLUGS,
      verified,
      MAX_CONFIGURED_BOARDS,
      LEVER_SEED_COMPANY_NAMES,
    )
    const boardConcurrency = readConcurrencyLimit(
      process.env[INGEST_BOARD_CONCURRENCY_ENV],
      INGEST_BOARD_CONCURRENCY,
    )
    const sources = [
      ...(greenhouseBoards.length > 0
        ? [
            createGreenhouseAdapter({
              boardTokens: greenhouseBoards.map(({ slug }) => slug),
              companyNamesByBoard: companyNamesByBoard(greenhouseBoards),
              boardConcurrency,
            }),
          ]
        : []),
      ...(ashbyBoards.length > 0
        ? [
            createAshbyAdapter({
              boardNames: ashbyBoards.map(({ slug }) => slug),
              companyNamesByBoard: companyNamesByBoard(ashbyBoards),
              boardConcurrency,
            }),
          ]
        : []),
      ...(leverBoards.length > 0
        ? [
            createLeverAdapter({
              boardSlugs: leverBoards.map(({ slug }) => slug),
              companyNamesByBoard: companyNamesByBoard(leverBoards),
              boardConcurrency,
            }),
          ]
        : []),
      createGetOnBrdAdapter(),
      createHackerNewsAdapter(),
      createJobicyAdapter(),
      // In list order: the first board keeps a cross-posted job.
      ...GITHUB_VAGAS_SOURCE_NAMES.map((source) =>
        createGithubVagasAdapter({ source, token: process.env.GITHUB_TOKEN }),
      ),
      createQuaveAdapter({ token: process.env.GITHUB_TOKEN }),
      createYCombinatorAdapter(),
      createWeWorkRemotelyAdapter(),
      createSmartRecruitersAdapter(),
      createRealWorkFromAnywhereAdapter(),
      // Brazilian recruiting roles; only with a Brazil partner key.
      ...(process.env.JOOBLE_API_KEY
        ? [createJoobleAdapter({ apiKey: process.env.JOOBLE_API_KEY })]
        : []),
      // Last on purpose: in-run dedupe keeps the first copy it sees, so every
      // other source wins over Himalayas, which only fills the gaps.
      createHimalayasAdapter(),
    ]
    const result = await runIngestion({
      db,
      sources,
      rawRetentionDays: readRawRetentionDays(process.env),
      keepRawPages: readKeepRawPages(process.env),
      cleanupDryRun: process.env[INGEST_CLEANUP_DRY_RUN_ENV] === "true",
      sourceConcurrency: readConcurrencyLimit(
        process.env[INGEST_SOURCE_CONCURRENCY_ENV],
        INGEST_SOURCE_CONCURRENCY,
      ),
    })
    await saveWeeklySnapshots(db)
    await purgeNeverConfirmedSignUps(db)
    console.log(JSON.stringify(result, null, 2))
    finishIngest(result)
  } finally {
    await disconnectDb(db)
    if (sentryEnabled) {
      await Sentry.flush(SENTRY_FLUSH_TIMEOUT_MS)
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(async (error) => {
    const sentryEnabled = initIngestSentry()
    console.error(error instanceof Error ? error.message : error)
    reportIngestCrash(error)
    if (sentryEnabled) {
      await Sentry.flush(SENTRY_FLUSH_TIMEOUT_MS)
    }
    process.exitCode = 1
  })
}
