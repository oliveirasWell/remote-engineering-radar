import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { createTestDb } from "@/lib/db/test/create-test-db"
import { CLEANUP_GUARD_MIN_ACTIVE_JOBS } from "./constants"
import { deleteUnlistedJobs } from "./delete-unlisted-jobs"

const LISTED_TITLE = "Senior Backend Engineer"
const UNLISTED_TITLE = "Junior Business Developer"

const seed = async (jobs: { title: string; isActive?: boolean; roleFocus?: string[] }[]) => {
  const db = await createTestDb()
  const company = await createCompaniesRepository(db).create({
    name: "Acme Robotics",
    slug: "acme-robotics",
    source: "greenhouse",
  })
  await createJobsRepository(db).upsertManyBySourceJobId(
    jobs.map((job, index) => ({
      companyId: company.id,
      source: "greenhouse",
      sourceJobId: String(index),
      url: `https://example.com/jobs/${index}`,
      roleFocus: ["software"],
      ...job,
    })),
  )
  const stored = () => db.job.findMany({ orderBy: { sourceJobId: "asc" } })
  return { db, companyId: company.id, stored }
}

describe("deleteUnlistedJobs", () => {
  it("deletes active and inactive unlisted jobs and refreshes the role focus of the rest", async () => {
    const { db, companyId, stored } = await seed([
      { title: LISTED_TITLE, roleFocus: [] },
      { title: UNLISTED_TITLE },
      { title: UNLISTED_TITLE, isActive: false },
    ])

    await expect(deleteUnlistedJobs(db)).resolves.toEqual({
      matched: 2,
      deleted: 2,
      skipped: false,
      companyIds: [companyId],
    })
    await expect(stored()).resolves.toMatchObject([
      { title: LISTED_TITLE, roleFocus: ["backend", "software"] },
    ])
  })

  it("only counts in a dry run", async () => {
    const { db, stored } = await seed([{ title: UNLISTED_TITLE }])

    await expect(deleteUnlistedJobs(db, { dryRun: true })).resolves.toMatchObject({
      matched: 1,
      deleted: 0,
      companyIds: [],
    })
    await expect(stored()).resolves.toHaveLength(1)
  })

  it("skips when it would delete an implausible share of the active jobs", async () => {
    const { db, stored } = await seed(
      Array.from({ length: CLEANUP_GUARD_MIN_ACTIVE_JOBS }, () => ({ title: UNLISTED_TITLE })),
    )

    await expect(deleteUnlistedJobs(db)).resolves.toMatchObject({
      matched: CLEANUP_GUARD_MIN_ACTIVE_JOBS,
      deleted: 0,
      skipped: true,
    })
    await expect(stored()).resolves.toHaveLength(CLEANUP_GUARD_MIN_ACTIVE_JOBS)
  })
})
