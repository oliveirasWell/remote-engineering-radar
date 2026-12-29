import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { TEST_COMPANY, TEST_JOB } from "@/lib/db/repositories/test-fixtures"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { createTestDb } from "@/lib/db/test/create-test-db"
import { saveWeeklySnapshots } from "./save-weekly-snapshots"

const NOW = new Date("2026-09-09T12:00:00Z")

const seed = async () => {
  const db = await createTestDb()
  const company = await createCompaniesRepository(db).create(TEST_COMPANY)
  const addJob = (sourceJobId: string, postedAt: string) =>
    createJobsRepository(db).create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId,
      title: sourceJobId,
      technologies: ["React"],
      postedAt: new Date(postedAt),
    })
  return { db, addJob }
}

describe("saveWeeklySnapshots", () => {
  it("upserts one snapshot per retained week", async () => {
    const { db, addJob } = await seed()
    await addJob("current", "2026-09-08T10:00:00Z")
    await addJob("previous", "2026-09-01T10:00:00Z")
    await saveWeeklySnapshots(db, NOW)
    await addJob("late", "2026-09-02T10:00:00Z")
    await saveWeeklySnapshots(db, NOW)

    await expect(createWeeklySnapshotsRepository(db).list()).resolves.toMatchObject([
      { week: "2026-W37", start: new Date("2026-09-07T00:00:00Z"), total: 1, companyCount: 1 },
      { week: "2026-W36", start: new Date("2026-08-31T00:00:00Z"), total: 2, companyCount: 1 },
    ])
  })

  it("logs a failure instead of throwing", async () => {
    const { db, addJob } = await seed()
    await addJob("current", "2026-09-08T10:00:00Z")
    await db.$executeRaw`DROP TABLE weekly_market_snapshots`
    const log = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(saveWeeklySnapshots(db, NOW)).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledWith(expect.stringContaining("save-weekly-snapshots"))
  })
})
