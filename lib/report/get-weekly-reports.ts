import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { computeWeeklyReports } from "./compute-weekly-reports"
import { REPORT_CACHE_LIFE } from "./constants"
import { isoWeek } from "./iso-week"
import { logReportError } from "./log-report-error"
import type { WeeklyReport } from "./types"

export const getWeeklyReports = async (): Promise<WeeklyReport[]> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)

  try {
    const db = getDb()
    const now = new Date()
    const currentWeek = isoWeek(now).week
    const stored = await createWeeklySnapshotsRepository(db)
      .list()
      .catch((error: unknown) => {
        logReportError("weekly-snapshots", error)
        return []
      })
    const past = stored.filter(({ week }) => week < currentWeek)
    const byWeek = new Map(
      [...(await computeWeeklyReports(db, now)), ...past].map((report) => [report.week, report]),
    )
    return [...byWeek.values()].sort((left, right) => right.week.localeCompare(left.week))
  } catch (error) {
    logReportError("weekly-reports", error)
    throw error
  }
}
