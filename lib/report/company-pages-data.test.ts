import { getDb } from "@/lib/db/client"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { TEST_COMPANY, TEST_JOB } from "@/lib/db/repositories/test-fixtures"
import { createTestDb } from "@/lib/db/test/create-test-db"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { getCompanyDirectoryData } from "./get-company-directory-data"
import { getCompanyProfileData } from "./get-company-profile-data"

vi.mock("@/lib/db/client", () => ({ getDb: vi.fn() }))

const IDLE_SLUG = "idle-co"

const seed = async () => {
  const db = await createTestDb()
  vi.mocked(getDb).mockReturnValue(db)
  const companies = createCompaniesRepository(db)
  const jobs = createJobsRepository(db)
  const active = await companies.create({ ...TEST_COMPANY, hiringScore: 0 })
  const idle = await companies.create({ ...TEST_COMPANY, name: "Idle", slug: IDLE_SLUG })
  const job = (sourceJobId: string, technologies: string[], countries: string[]) =>
    jobs.create({
      ...TEST_JOB,
      companyId: active.id,
      sourceJobId,
      technologies,
      countries,
      postedAt: new Date(),
    })
  await job("a", ["React", "TypeScript"], ["brazil", "denver"])
  await job("b", ["TypeScript"], ["brazil", "latam"])
  await jobs.create({
    ...TEST_JOB,
    companyId: idle.id,
    sourceJobId: "old",
    technologies: ["Go"],
    postedAt: new Date(Date.now() - JOB_MAX_AGE_MS - 1000),
  })
  return active
}

describe("company page readers", () => {
  it("lists only companies with active jobs, with their most frequent facets", async () => {
    const active = await seed()

    await expect(getCompanyDirectoryData()).resolves.toStrictEqual([
      expect.objectContaining({
        slug: active.slug,
        openEngineeringJobs: 2,
        technologies: ["TypeScript", "React"],
        countries: ["brazil", "latam"],
      }),
    ])
  })

  it("reads a profile by slug", async () => {
    const active = await seed()

    const profile = await getCompanyProfileData(active.slug)

    expect(profile?.company.name).toBe(active.name)
    expect(profile?.jobs).toHaveLength(2)
    expect(profile?.technologies).toStrictEqual(["TypeScript", "React"])
    expect(profile?.countries).toStrictEqual(["brazil", "latam"])
  })

  it.each([IDLE_SLUG, "no-such-company"])("has no profile for %s", async (slug) => {
    await seed()

    await expect(getCompanyProfileData(slug)).resolves.toBeNull()
  })
})
