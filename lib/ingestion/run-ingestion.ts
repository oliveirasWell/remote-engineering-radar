import {
  classifyJob,
  isListedJob,
  shouldPersistClassifiedJob,
} from "@/lib/classification/classify-job"
import type { NewCompany } from "@/lib/companies/types"
import type { RootDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createAtsBoardsRepository, type Ats } from "@/lib/db/repositories/ats-boards-repository"
import { createHiringSignalsRepository } from "@/lib/db/repositories/hiring-signals-repository"
import { createIngestRawPagesRepository } from "@/lib/db/repositories/ingest-raw-pages-repository"
import { createIngestionRunsRepository } from "@/lib/db/repositories/ingestion-runs-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { normalizeCompanyName } from "@/lib/deduplication/normalize"
import { deduplicateJobs } from "@/lib/deduplication/deduplicate-jobs"
import { dropCrossPosts } from "@/lib/deduplication/drop-cross-posts"
import { mergeCountryCopies } from "@/lib/deduplication/merge-country-copies"
import { detectHiringSignals } from "@/lib/hiring-signals/detect-hiring-signals"
import { INGEST_SOURCE_CONCURRENCY } from "@/lib/concurrency/constants"
import { createAsyncLock } from "@/lib/concurrency/create-async-lock"
import { mapWithConcurrency } from "@/lib/concurrency/map-with-concurrency"
import { INGESTION_TRANSACTION_TIMEOUT_MS } from "@/lib/ingestion/constants"
import { deleteUnlistedJobs } from "@/lib/ingestion/delete-unlisted-jobs"
import { HIMALAYAS_SOURCE_NAME } from "@/lib/sources/himalayas/constants"
import { isRateLimitedSource } from "@/lib/ingestion/rate-limited-sources"
import { INGEST_RAW_RETENTION_DAYS } from "@/lib/ingestion/raw-pages/constants"
import { saveRawPages, type SaveRawPagesInput } from "@/lib/ingestion/raw-pages/save-raw-pages"
import { median } from "@/lib/ingestion/median/median"
import { defaultWorkModel, isKeptWorkModel } from "@/lib/jobs/work-model/is-kept-work-model"
import { resolveJobCountries } from "@/lib/jobs/countries"
import { JOB_MAX_AGE_MS, JOB_RETENTION_MS, REMOTE_POLICY_REMOTE } from "@/lib/jobs/constants"
import type { JobCard } from "@/lib/jobs/types"
import { contentHash } from "@/lib/jobs/content-hash"
import { scoreClassifiedJob } from "@/lib/scoring/score-job"
import { discoverBoards } from "@/lib/sources/board-discovery/discover-boards"
import { withRawSource, type RawPageCapture } from "@/lib/sources/raw-fetch-context"
import type { BoardFailure, JobSource, NormalizedJob } from "@/lib/sources/types"
import { isSafeExternalUrl } from "@/lib/urls/external-url"

export type IngestionLogger = {
  info: (message: string) => void
  error: (message: string) => void
}

export type IngestionSourceResult = {
  name: string
  fetched: number
  persisted: number
  error?: string
  failedBoards?: BoardFailure[]
}

export type IngestionResult = {
  sources: IngestionSourceResult[]
  persistedJobs: number
  companiesUpdated: number
}

type EnrichedJob = NormalizedJob & {
  score: number
  geographies: ReturnType<typeof classifyJob>["geography"]
  countries: string[]
  roleFocus: string[]
  shouldPersist: boolean
  isListed: boolean
}

const toSlug = (name: string): string =>
  normalizeCompanyName(name).replaceAll(" ", "-") || "unknown-company"

const isPostedBeyondMaxAge = (job: NormalizedJob, now: Date, maxAgeMs: number): boolean =>
  job.postedAt ? now.getTime() - job.postedAt.getTime() > maxAgeMs : false

const enrichJob = (job: NormalizedJob, now: Date): EnrichedJob => {
  const classification = classifyJob({
    source: job.source,
    title: job.title,
    description: job.description,
    location: job.location,
    remotePolicy: job.remotePolicy,
    technologies: job.technologies,
  })
  const geographies = classification.geography
  const countries = resolveJobCountries({
    sourceCountries: job.countries,
    location: job.location,
  })
  // Resolve the work model before scoring, so a role filed as on-site by
  // default carries the same on-site penalty the detail page applies.
  const workModel = classification.remotePolicy ?? defaultWorkModel(countries)
  const scored = scoreClassifiedJob({ ...classification, remotePolicy: workModel }, job.seniority)
  const remotePolicy = workModel ?? job.remotePolicy

  return {
    ...job,
    technologies: classification.technologies,
    seniority: classification.seniority ?? job.seniority,
    remotePolicy,
    score: scored.score,
    geographies,
    countries,
    roleFocus: classification.roleFocus,
    shouldPersist:
      shouldPersistClassifiedJob(classification) &&
      isKeptWorkModel(remotePolicy, countries) &&
      !isPostedBeyondMaxAge(job, now, JOB_MAX_AGE_MS),
    isListed: isListedJob(classification),
  }
}

const HOUR_MS = 3_600_000

/** Hours since posting for the jobs that carry a date, as the source reports it. */
const medianAgeHours = (jobs: readonly NormalizedJob[], now: Date): number | undefined =>
  median(
    jobs.flatMap((job) =>
      job.postedAt ? [(now.getTime() - job.postedAt.getTime()) / HOUR_MS] : [],
    ),
  )

const removeMissingVerifiedBoards = async (
  db: RootDb,
  sources: IngestionSourceResult[],
  logger: IngestionLogger,
): Promise<void> => {
  const boards = createAtsBoardsRepository(db)
  for (const source of sources) {
    if (source.name !== "greenhouse" && source.name !== "ashby" && source.name !== "lever") {
      continue
    }
    for (const failure of source.failedBoards ?? []) {
      if (failure.status !== 404) {
        continue
      }
      try {
        await boards.remove(source.name as Ats, failure.board)
      } catch (error) {
        logger.error(`Failed to remove ${source.name} board ${failure.board}: ${String(error)}`)
      }
    }
  }
}

/** Runs before the ingest transaction, so its failure costs the run nothing. */
const cleanUpUnlistedJobs = async (
  db: RootDb,
  dryRun: boolean,
  logger: IngestionLogger,
): Promise<string[]> => {
  try {
    const { matched, deleted, skipped, companyIds } = await deleteUnlistedJobs(db, { dryRun })
    if (skipped) {
      logger.error(`Cleanup skipped: ${matched} unlisted jobs is too large a share to delete`)
    } else {
      logger.info(
        dryRun
          ? `Cleanup dry run: would delete ${matched} unlisted jobs`
          : `Cleanup: deleted ${deleted} unlisted jobs`,
      )
    }
    return companyIds
  } catch (error) {
    logger.error(
      `Cleanup of unlisted jobs failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    return []
  }
}

/**
 * A deleted copy comes back whenever a partial feed lists it without the kept
 * one: it is neither new nor changed.
 */
const uncountReinsertedCopies = (
  copies: readonly { sourceJobId: string }[],
  newIds: ReadonlySet<string>,
  countsBySource: readonly Map<string, number>[],
): void => {
  const reinserted = copies.filter((copy) => newIds.has(copy.sourceJobId)).length
  if (reinserted > 0) {
    countsBySource.forEach((counts) => {
      counts.set(HIMALAYAS_SOURCE_NAME, counts.get(HIMALAYAS_SOURCE_NAME)! - reinserted)
    })
  }
}

const fetchOneSource = async (
  source: JobSource,
  collect: (page: RawPageCapture) => void,
  logger: IngestionLogger,
): Promise<{
  result: IngestionSourceResult
  jobs: NormalizedJob[]
  complete: boolean
}> => {
  try {
    const { jobs, complete, failedBoards } = await withRawSource(source.name, collect, () =>
      source.fetchJobs(),
    )
    logger.info(`Source ${source.name}: fetched ${jobs.length} jobs`)
    return {
      jobs,
      complete,
      result: {
        name: source.name,
        fetched: jobs.length,
        persisted: 0,
        ...(failedBoards?.length ? { failedBoards } : {}),
      },
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`Source ${source.name} failed: ${message}`)
    return {
      jobs: [],
      complete: false,
      result: {
        name: source.name,
        fetched: 0,
        persisted: 0,
        error: message,
      },
    }
  }
}

const fetchSources = async (
  sources: readonly JobSource[],
  collect: (page: RawPageCapture) => void,
  logger: IngestionLogger,
  concurrency: number,
): Promise<{
  sourceResults: IngestionSourceResult[]
  fetchedJobs: NormalizedJob[]
  completeSources: ReadonlySet<string>
}> => {
  const rateLock = createAsyncLock()
  const fetched = await mapWithConcurrency(sources, concurrency, (source) => {
    const run = () => fetchOneSource(source, collect, logger)
    return isRateLimitedSource(source.name) ? rateLock(run) : run()
  })

  return {
    sourceResults: fetched.map((row) => row.result),
    fetchedJobs: fetched.flatMap((row) => row.jobs),
    completeSources: new Set(fetched.flatMap((row) => (row.complete ? [row.result.name] : []))),
  }
}

export const runIngestion = async (options: {
  db: RootDb
  sources: JobSource[]
  logger?: IngestionLogger
  completedAt?: () => Date
  now?: () => Date
  rawRetentionDays?: number
  keepRawPages?: boolean
  saveRawPages?: (db: RootDb, input: SaveRawPagesInput) => Promise<void>
  sourceConcurrency?: number
  cleanupDryRun?: boolean
}): Promise<IngestionResult> => {
  const logger = options.logger ?? {
    info: (message: string) => console.info(message),
    error: (message: string) => console.error(message),
  }
  const now = options.now?.() ?? new Date()

  const captures: RawPageCapture[] = []
  const { sourceResults, fetchedJobs, completeSources } = await fetchSources(
    options.sources,
    (page) => {
      captures.push(page)
    },
    logger,
    options.sourceConcurrency ?? INGEST_SOURCE_CONCURRENCY,
  )

  const enriched = fetchedJobs
    .filter((job) => isSafeExternalUrl(job.url))
    .map((job) => enrichJob(job, now))
  const persistable = enriched.filter((job) => job.shouldPersist)
  // `persistable` still counts unlisted jobs: it is the quality gate's
  // `eligible`, which has to stay comparable with earlier runs.
  const { jobs: uniqueJobs } = deduplicateJobs(
    mergeCountryCopies(dropCrossPosts(persistable.filter((job) => job.isListed))),
  )

  // Match sequential upserts: last name/source wins, but only safe URLs
  // replace websites, so each entry reads the one it replaces.
  const companyInputsBySlug = uniqueJobs.reduce((bySlug, job) => {
    const slug = toSlug(job.company.name)
    return bySlug.set(slug, {
      name: job.company.name,
      slug,
      websiteUrl: isSafeExternalUrl(job.company.websiteUrl)
        ? job.company.websiteUrl
        : bySlug.get(slug)?.websiteUrl,
      source: job.source,
    })
  }, new Map<string, NewCompany>())

  const cleanupDryRun = options.cleanupDryRun === true
  const cleanedCompanyIds = await cleanUpUnlistedJobs(options.db, cleanupDryRun, logger)

  const persistedBySource = new Map<string, number>()
  const newJobsBySource = new Map<string, number>()
  const changedJobsBySource = new Map<string, number>()
  const unchangedJobsBySource = new Map<string, number>()

  const { persistedJobs, companiesUpdated, runId } = await options.db.$transaction(
    async (tx) => {
      const companiesRepository = createCompaniesRepository(tx)
      const jobsRepository = createJobsRepository(tx)
      const hiringSignalsRepository = createHiringSignalsRepository(tx)
      const ingestionRunsRepository = createIngestionRunsRepository(tx)
      const companyIds = new Set<string>(cleanedCompanyIds)
      const companyIdsBySlug = new Map<string, string>()
      const newHimalayasIds = new Set<string>()

      for (const { id, slug } of await companiesRepository.upsertManyBySlug([
        ...companyInputsBySlug.values(),
      ])) {
        companyIdsBySlug.set(slug, id)
        companyIds.add(id)
      }

      for (const [source, jobs] of Map.groupBy(uniqueJobs, (job) => job.source)) {
        const storedHashes = await jobsRepository.findStoredContentHashes(
          source,
          jobs.map((job) => job.sourceJobId),
        )
        const newJobs = jobs.filter((job) => !storedHashes.has(job.sourceJobId))
        newJobsBySource.set(source, newJobs.length)
        if (source === HIMALAYAS_SOURCE_NAME) {
          newJobs.forEach((job) => newHimalayasIds.add(job.sourceJobId))
        }
        const changedJobs = jobs.filter(
          (job) =>
            storedHashes.get(job.sourceJobId) !==
            contentHash({
              title: job.title,
              url: job.url,
              location: job.location,
              description: job.description,
              remotePolicy: job.remotePolicy,
              countries: job.countries,
            }),
        ).length
        changedJobsBySource.set(source, changedJobs)
        unchangedJobsBySource.set(source, jobs.length - changedJobs)
      }

      const persistedJobs = await jobsRepository.upsertManyBySourceJobId(
        uniqueJobs.map((job) => {
          const scoredJob = job as EnrichedJob
          return {
            companyId: companyIdsBySlug.get(toSlug(job.company.name))!,
            source: job.source,
            sourceJobId: job.sourceJobId,
            title: job.title,
            url: job.url,
            location: job.location,
            remotePolicy: job.remotePolicy,
            description: job.description,
            technologies: job.technologies,
            geographies: scoredJob.geographies,
            countries: scoredJob.countries,
            roleFocus: scoredJob.roleFocus,
            seniority: job.seniority,
            score: scoredJob.score,
            postedAt: job.postedAt,
            isActive: true,
          }
        }),
      )
      uniqueJobs.forEach((job) => {
        persistedBySource.set(job.source, (persistedBySource.get(job.source) ?? 0) + 1)
      })

      for (const sourceResult of sourceResults) {
        if (sourceResult.error !== undefined) {
          continue
        }

        const sourceJobIds = new Set(
          uniqueJobs
            .filter((job) => job.source === sourceResult.name)
            .map((job) => job.sourceJobId),
        )
        // Partial feeds can retire observed ineligible jobs and duplicates,
        // but only complete snapshots can retire jobs that were not observed.
        const deactivatedJobs = completeSources.has(sourceResult.name)
          ? await jobsRepository.deactivateMissingBySource(sourceResult.name, [...sourceJobIds])
          : await jobsRepository.deactivateBySourceJobIds(
              sourceResult.name,
              fetchedJobs
                .filter(
                  (job) => job.source === sourceResult.name && !sourceJobIds.has(job.sourceJobId),
                )
                .map((job) => job.sourceJobId),
            )
        deactivatedJobs.forEach((job) => companyIds.add(job.companyId))
      }

      const agedOut = await jobsRepository.deactivateOlderThan(JOB_MAX_AGE_MS, now)
      agedOut.forEach((job) => companyIds.add(job.companyId))

      const countryCopies = await jobsRepository.mergeHimalayasCountryCopies({
        dryRun: cleanupDryRun,
      })
      countryCopies.forEach((job) => companyIds.add(job.companyId))
      if (!cleanupDryRun) {
        uncountReinsertedCopies(countryCopies, newHimalayasIds, [
          newJobsBySource,
          changedJobsBySource,
        ])
      }
      logger.info(
        cleanupDryRun
          ? `Cleanup dry run: would delete ${countryCopies.length} Himalayas country copies`
          : `Cleanup: deleted ${countryCopies.length} Himalayas country copies`,
      )

      const aggregatorTwins = await jobsRepository.deactivateAggregatorTwins()
      aggregatorTwins.forEach((job) => companyIds.add(job.companyId))

      const himalayasTwins = await jobsRepository.deactivateHimalayasTwins()
      himalayasTwins.forEach((job) => companyIds.add(job.companyId))

      await jobsRepository.deleteInactiveOlderThan(JOB_RETENTION_MS, now)

      // One batched read instead of one query per touched company, and
      // without the description column, which signal detection never reads.
      const jobsByCompany = new Map<string, JobCard[]>()
      // Hiring signals and the companies to watch describe remote hiring.
      for (const job of (
        await jobsRepository.listCardsByCompanyIds([...companyIds], {
          activeOnly: true,
        })
      ).filter((card) => card.remotePolicy === REMOTE_POLICY_REMOTE)) {
        const existing = jobsByCompany.get(job.companyId)
        if (existing) {
          existing.push(job)
        } else {
          jobsByCompany.set(job.companyId, [job])
        }
      }

      const detected = [...companyIds].map((companyId) => {
        const companyJobs = jobsByCompany.get(companyId) ?? []
        const detection = detectHiringSignals({
          companyName: companyId,
          jobs: companyJobs.map((job) => ({
            title: job.title,
            technologies: job.technologies,
            postedAt: job.postedAt,
            firstSeenAt: job.firstSeenAt,
            isActive: job.isActive,
            sourceUrl: isSafeExternalUrl(job.url) ? job.url : undefined,
          })),
          now,
        })

        return {
          companyId,
          hiringScore: detection.hiringScore,
          signals: detection.signals.map((signal) => ({
            companyId,
            type: signal.type,
            description: signal.description,
            sourceUrl: signal.sourceUrl,
            score: signal.score,
          })),
        }
      })

      await hiringSignalsRepository.replaceForCompanies(detected)
      const companiesUpdated = detected.length

      const runId = await ingestionRunsRepository.record({
        completedAt: options.completedAt?.(),
        persistedJobs,
        companiesUpdated,
        sources: sourceResults.map((result) => {
          const eligible = persistable.filter((job) => job.source === result.name)
          return {
            source: result.name,
            fetched: result.fetched,
            eligible: eligible.length,
            persisted: persistedBySource.get(result.name) ?? 0,
            newJobs: newJobsBySource.get(result.name) ?? 0,
            changedJobs: changedJobsBySource.get(result.name) ?? 0,
            unchangedJobs: unchangedJobsBySource.get(result.name) ?? 0,
            medianAgeHours: medianAgeHours(eligible, now),
            error: result.error,
          }
        }),
      })

      return { persistedJobs, companiesUpdated, runId }
    },
    { timeout: INGESTION_TRANSACTION_TIMEOUT_MS },
  )

  const sources = sourceResults.map((source) => ({
    ...source,
    persisted: persistedBySource.get(source.name) ?? 0,
  }))

  logger.info(`Ingestion complete: ${persistedJobs} jobs across ${companiesUpdated} companies`)

  const storeRawPages = options.saveRawPages ?? saveRawPages
  // A failed source keeps its pages so the run can be replayed; the next
  // clean run clears them.
  const failedSources = new Set(
    sourceResults.flatMap((source) => (source.error === undefined ? [] : [source.name])),
  )
  const keepRawPages = options.keepRawPages === true || failedSources.size > 0
  try {
    await (keepRawPages
      ? storeRawPages(options.db, {
          runId,
          pages: options.keepRawPages
            ? captures
            : captures.filter((page) => failedSources.has(page.source)),
          retentionDays: options.rawRetentionDays ?? INGEST_RAW_RETENTION_DAYS,
          now,
        })
      : createIngestRawPagesRepository(options.db).truncate())
  } catch (error) {
    logger.error(`Raw page store failed: ${error instanceof Error ? error.message : String(error)}`)
  }

  await removeMissingVerifiedBoards(options.db, sourceResults, logger)

  try {
    const { checked, verified } = await discoverBoards({ db: options.db, now })
    logger.info(`Board discovery: checked ${checked} companies, verified ${verified} boards`)
  } catch (error) {
    logger.error(
      `Board discovery failed: ${error instanceof Error ? error.message : String(error)}`,
    )
  }

  return {
    sources,
    persistedJobs,
    companiesUpdated,
  }
}
