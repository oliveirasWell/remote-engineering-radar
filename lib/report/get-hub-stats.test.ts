import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { TEST_COMPANY, TEST_JOB } from "@/lib/db/repositories/test-fixtures"
import { createTestDb } from "@/lib/db/test/create-test-db"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { getHubStats } from "./get-hub-stats"

vi.mock("@/lib/db/client", () => ({ getDb: vi.fn() }))

const BUSY = { ...TEST_COMPANY, name: "Busy", slug: "busy-co" }
const QUIET = { ...TEST_COMPANY, name: "Quiet", slug: "quiet-co" }

const seed = async () => {
  const db = await createTestDb()
  vi.mocked(getDb).mockReturnValue(db)
  const companies = createCompaniesRepository(db)
  const jobs = createJobsRepository(db)
  const busy = await companies.create(BUSY)
  const quiet = await companies.create(QUIET)
  const job = (
    companyId: string,
    sourceJobId: string,
    countries: string[],
    seniority = "senior",
    postedAt = new Date(),
  ) =>
    jobs.create({
      ...TEST_JOB,
      technologies: [...TEST_JOB.technologies],
      companyId,
      sourceJobId,
      countries,
      seniority,
      postedAt,
    })
  await job(quiet.id, "a", ["brazil"])
  await job(busy.id, "b", ["brazil"])
  await job(busy.id, "c", ["latam", "denver"])
  await job(busy.id, "junior", ["brazil"], "junior")
  await job(busy.id, "old", ["brazil"], "senior", new Date(Date.now() - JOB_MAX_AGE_MS - 1000))
}

describe("getHubStats", () => {
  it("aggregates only the listed jobs of the hub", async () => {
    await seed()

    await expect(getHubStats({ seniority: "senior" })).resolves.toStrictEqual({
      total: 3,
      companies: [
        { name: BUSY.name, slug: BUSY.slug, openJobs: 2 },
        { name: QUIET.name, slug: QUIET.slug, openJobs: 1 },
      ],
      technologies: [...TEST_JOB.technologies].sort(),
      countries: ["brazil", "latam"],
    })
  })

  it("is empty when the hub lists nothing", async () => {
    await seed()

    await expect(getHubStats({ country: "india" })).resolves.toStrictEqual({
      total: 0,
      companies: [],
      technologies: [],
      countries: [],
    })
  })
})
