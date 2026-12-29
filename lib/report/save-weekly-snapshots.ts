import type { Db } from "@/lib/db/client"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { computeWeeklyReports } from "./compute-weekly-reports"
import { logReportError } from "./log-report-error"

export const saveWeeklySnapshots = async (db: Db, now = new Date()): Promise<void> => {
  try {
    const snapshots = createWeeklySnapshotsRepository(db)
    for (const report of await computeWeeklyReports(db, now)) {
      await snapshots.upsert(report)
    }
  } catch (error) {
    logReportError("save-weekly-snapshots", error)
  }
}
