import type { Db } from "@/lib/db/client"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { computeWeeklyReports } from "./compute-weekly-reports"
import { logReportError } from "./log-report-error"

/**
 * Retention never deletes from a week `computeWeeklyReports` returns, so running
 * after ingest's cleanup loses nothing. A week keeps its last snapshot once it
 * ages out. Never throws: history must not fail the ingest.
 */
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
