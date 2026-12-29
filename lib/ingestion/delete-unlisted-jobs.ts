import { isListedJob } from "@/lib/classification/classify-job"
import type { RootDb } from "@/lib/db/client"
import { chunkRows } from "@/lib/db/repositories/jobs-repository"
import {
  CLEANUP_BATCH_SIZE,
  CLEANUP_GUARD_MIN_ACTIVE_JOBS,
  CLEANUP_MAX_ACTIVE_SHARE,
} from "./constants"
import { classifyStoredJob } from "./reclassify-active-jobs"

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
  return {
    id: row.id,
    companyId: row.companyId,
    isActive: row.isActive,
    listed: isListedJob(classification),
    roleFocus: classification.roleFocus,
    refocused: JSON.stringify(classification.roleFocus) !== JSON.stringify(row.roleFocus),
  }
}

type Verdict = ReturnType<typeof toVerdict>

const readVerdicts = async (db: RootDb, cursor?: string): Promise<Verdict[]> => {
  const rows = await readBatch(db, cursor)
  const lastId = rows.at(-1)?.id
  const verdicts = rows.map(toVerdict)
  return lastId === undefined ? verdicts : [...verdicts, ...(await readVerdicts(db, lastId))]
}

const toIdBatches = (verdicts: readonly Verdict[]): string[][] =>
  chunkRows(
    verdicts.map((verdict) => verdict.id),
    CLEANUP_BATCH_SIZE,
  )

export const deleteUnlistedJobs = async (
  db: RootDb,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<{ matched: number; deleted: number; skipped: boolean; companyIds: string[] }> => {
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

  for (const ids of toIdBatches(unlisted)) {
    result.deleted += (await db.job.deleteMany({ where: { id: { in: ids } } })).count
  }

  const refocused = verdicts.filter((verdict) => verdict.listed && verdict.refocused)
  for (const group of Map.groupBy(refocused, (verdict) => verdict.roleFocus.join()).values()) {
    for (const ids of toIdBatches(group)) {
      await db.job.updateMany({
        where: { id: { in: ids } },
        data: { roleFocus: group[0]!.roleFocus },
      })
    }
  }

  return { ...result, companyIds: [...new Set(unlisted.map((verdict) => verdict.companyId))] }
}
