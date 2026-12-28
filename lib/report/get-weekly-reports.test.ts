import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { TEST_COMPANY, TEST_JOB } from "@/lib/db/repositories/test-fixtures"
import { createWeeklySnapshotsRepository } from "@/lib/db/repositories/weekly-snapshots-repository"
import { createTestDb } from "@/lib/db/test/create-test-db"
import type { NewJob } from "@/lib/jobs/types"
import { getWeeklyReports } from "./get-weekly-reports"
import { TEST_WEEKLY_REPORT } from "./test-fixtures"

vi.mock("@/lib/db/client", () => ({ getDb: vi.fn() }))

const NOW = new Date("2026-09-09T12:00:00Z")
const THIS_WEEK = new Date("2026-09-08T10:00:00Z")
const LAST_WEEK = new Date("2026-09-01T10:00:00Z")
const BUSY = { ...TEST_COMPANY, name: "Busy", slug: "busy-co" }
const QUIET = { ...TEST_COMPANY, name: "Quiet", slug: "quiet-co" }

const seed = async () => {
  const db = await createTestDb()
  vi.mocked(getDb).mockReturnValue(db)
  const companies = createCompaniesRepository(db)
  const jobs = createJobsRepository(db)
  const busy = await companies.create(BUSY)
  const quiet = await companies.create(QUIET)
  const job = (sourceJobId: string, overrides: Partial<NewJob> = {}) =>
    jobs.create({
      ...TEST_JOB,
      companyId: busy.id,
      sourceJobId,
      title: sourceJobId,
      technologies: ["React"],
      countries: ["brazil"],
      roleFocus: ["react"],
      seniority: "senior",
      postedAt: THIS_WEEK,
      ...overrides,
    })
  return { db, job, quiet }
}

describe("getWeeklyReports", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("groups remote jobs by the ISO week of their effective date, newest first", async () => {
    const { job, quiet } = await seed()
    await job("a")
    await job("b", { countries: ["latam", "denver"], seniority: "junior", roleFocus: ["ai"] })
    // No posting date: the first sighting dates it.
    await job("c", { companyId: quiet.id, postedAt: null, firstSeenAt: THIS_WEEK })
    await job("closed", { postedAt: LAST_WEEK, isActive: false, seniority: null, roleFocus: [] })

    await expect(getWeeklyReports()).resolves.toStrictEqual([
      {
        week: "2026-W37",
        start: new Date("2026-09-07T00:00:00Z"),
        inProgress: true,
        total: 3,
        companyCount: 2,
        companies: [
          { name: BUSY.name, slug: BUSY.slug, openJobs: 2 },
          { name: QUIET.name, slug: QUIET.slug, openJobs: 1 },
        ],
        technologies: ["React"],
        countries: ["brazil", "latam"],
        focus: [
          { slug: "engineering", count: 2 },
          { slug: "ai", count: 1 },
        ],
        seniority: [
          { slug: "junior", count: 1 },
          { slug: "senior", count: 2 },
        ],
      },
      expect.objectContaining({
        week: "2026-W36",
        inProgress: false,
        total: 1,
        focus: [],
        seniority: [],
      }),
    ])
  })

  it("leaves out non-remote, future-dated, and weeks older than retention", async () => {
    const { job } = await seed()
    await job("onsite", { remotePolicy: "onsite" })
    await job("future", { postedAt: new Date("2026-09-20T00:00:00Z") })
    // Retention reaches back to July 11; its week has already lost deleted rows.
    await job("partial-week", { postedAt: new Date("2026-07-12T00:00:00Z") })

    await expect(getWeeklyReports()).resolves.toStrictEqual([])
  })

  it("counts an aggregator copy retired as a duplicate only once", async () => {
    const { job } = await seed()
    await job("direct", { source: "greenhouse", title: "Senior Engineer" })
    await job("twin", { source: "himalayas", title: "Senior  engineer!", isActive: false })
    await job("only-copy", { source: "himalayas", title: "Staff Engineer", isActive: false })

    await expect(getWeeklyReports()).resolves.toMatchObject([{ total: 2 }])
  })

  it("prefers a past week's snapshot and keeps the current week live", async () => {
    const { db, job } = await seed()
    await job("now")
    await job("last-week", { postedAt: LAST_WEEK })
    const snapshots = createWeeklySnapshotsRepository(db)
    const snapshot = (week: string, start: string) =>
      snapshots.upsert({ ...TEST_WEEKLY_REPORT, week, start: new Date(start), total: 40 })
    await snapshot("2026-W37", "2026-09-07T00:00:00Z")
    await snapshot("2026-W36", "2026-08-31T00:00:00Z")
    await snapshot("2026-W01", "2025-12-29T00:00:00Z")

    await expect(getWeeklyReports()).resolves.toMatchObject([
      { week: "2026-W37", total: 1, inProgress: true },
      { week: "2026-W36", total: 40, inProgress: false },
      { week: "2026-W01", total: 40, inProgress: false },
    ])
  })

  it("falls back to the live weeks when snapshots cannot be read", async () => {
    const { db, job } = await seed()
    await job("now")
    await db.$executeRaw`DROP TABLE weekly_market_snapshots`
    const log = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(getWeeklyReports()).resolves.toMatchObject([{ week: "2026-W37", total: 1 }])
    expect(log).toHaveBeenCalledOnce()
  })
})
