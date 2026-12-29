import { isListedJob } from "@/lib/classification/classify-job"
import type { RootDb } from "@/lib/db/client"
import { chunkRows } from "@/lib/db/repositories/jobs-repository"
import {
  CLEANUP_BATCH_SIZE,
  CLEANUP_GUARD_MIN_ACTIVE_JOBS,
  CLEANUP_MAX_ACTIVE_SHARE,
} from "./constants"
import { classifyStoredJob } from "./reclassify-active-jobs"

export type DeleteUnlistedJobsResult = {
  /** Stored jobs, active or not, that the classifier no longer lists. */
  matched: number
  deleted: number
  /** The safety guard refused the run. */
  skipped: boolean
  /** Companies that lost a job. */
  companyIds: string[]
}

const readBatch = (db: RootDb, cursor: string | undefined) =>
  db.job.findMany({
    select: {
      id: true,
      companyId: true,
      isActive: true,
      source: true,
      title: true,
      description: true,
      location: true,
      remotePolicy: true,
      technologies: true,
      roleFocus: true,
    },
    orderBy: { id: "asc" },
    take: CLEANUP_BATCH_SIZE,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  })

const toVerdict = (row: Awaited<ReturnType<typeof readBatch>>[number]) => {
  const classification = classifyStoredJob(row)
  const roleFocus = JSON.stringify(classification.roleFocus)
  return {
    id: row.id,
    companyId: row.companyId,
    isActive: row.isActive,
    listed: isListedJob(classification),
    newRoleFocus: roleFocus === JSON.stringify(row.roleFocus) ? undefined : roleFocus,
  }
}

/** Keeps only the verdicts, so descriptions do not pile up in memory. */
const readVerdicts = async (
  db: RootDb,
  cursor?: string,
): Promise<ReturnType<typeof toVerdict>[]> => {
  const rows = await readBatch(db, cursor)
  const lastId = rows.at(-1)?.id
  const verdicts = rows.map(toVerdict)
  return lastId === undefined ? verdicts : [...verdicts, ...(await readVerdicts(db, lastId))]
}

/**
 * Re-judges every stored job with the current classifier instead of its stored
 * `role_focus`: deletes the unlisted ones and rewrites the focus of the rest.
 * Clicks go with their job (`job_daily_clicks` cascades).
 */
export const deleteUnlistedJobs = async (
  db: RootDb,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<DeleteUnlistedJobsResult> => {
  const verdicts = await readVerdicts(db)
  const unlisted = verdicts.filter((verdict) => !verdict.listed)
  const activeCount = verdicts.filter((verdict) => verdict.isActive).length
  const skipped =
    activeCount >= CLEANUP_GUARD_MIN_ACTIVE_JOBS &&
    unlisted.filter((verdict) => verdict.isActive).length > activeCount * CLEANUP_MAX_ACTIVE_SHARE
  const result = { matched: unlisted.length, deleted: 0, skipped, companyIds: [] }
  if (dryRun || skipped) {
    return result
  }

  for (const batch of chunkRows(unlisted, CLEANUP_BATCH_SIZE)) {
    const { count } = await db.job.deleteMany({
      where: { id: { in: batch.map((verdict) => verdict.id) } },
    })
    result.deleted += count
  }

  const changed = verdicts.filter((verdict) => verdict.listed && verdict.newRoleFocus !== undefined)
  for (const [roleFocus, group] of Map.groupBy(changed, (verdict) => verdict.newRoleFocus!)) {
    for (const batch of chunkRows(group, CLEANUP_BATCH_SIZE)) {
      await db.job.updateMany({
        where: { id: { in: batch.map((verdict) => verdict.id) } },
        data: { roleFocus: JSON.parse(roleFocus) as string[] },
      })
    }
  }

  return { ...result, companyIds: [...new Set(unlisted.map((verdict) => verdict.companyId))] }
}
