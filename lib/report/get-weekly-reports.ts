import { cacheLife } from "next/cache"
import { getDb, type Db } from "@/lib/db/client"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { computeWeeklyReports } from "./compute-weekly-reports"
import { REPORT_CACHE_LIFE } from "./constants"
import { isoWeek } from "./iso-week"
import { logReportError } from "./log-report-error"
import type { WeeklyReport } from "./types"

/** Vercel deploys while the migration runs, so a missing table must not take the reports down. */
const readSnapshots = async (db: Db): Promise<WeeklyReport[]> => {
  try {
    return await createWeeklySnapshotsRepository(db).list()
  } catch (error) {
    logReportError("weekly-snapshots", error)
    return []
  }
}

/** Newest week first. A past week's snapshot wins: ingest may have deleted some of its jobs. */
export const getWeeklyReports = async (): Promise<WeeklyReport[]> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const now = new Date()
    const currentWeek = isoWeek(now).week
    const past = (await readSnapshots(db)).filter(({ week }) => week < currentWeek)
    const byWeek = new Map(
      [...(await computeWeeklyReports(db, now)), ...past].map((report) => [report.week, report]),
    )
    return [...byWeek.values()].sort((left, right) => right.week.localeCompare(left.week))
  } catch (error) {
    logReportError("weekly-reports", error)
    throw error
  }
}
