import { createTestDb } from "@/lib/db/test/create-test-db"
import { createCompaniesRepository } from "@/lib/db/repositories/companies-repository"
import { createIngestionRunsRepository } from "@/lib/db/repositories/ingestion-runs-repository"
import { createHiringSignalsRepository } from "@/lib/db/repositories/hiring-signals-repository"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { createAtsBoardsRepository } from "@/lib/db/repositories/ats-boards-repository"
import { JOB_RETENTION_MS } from "@/lib/jobs/constants"
import { scoreJob } from "@/lib/scoring/score-job"
import { GREENHOUSE_SOURCE_NAME } from "@/lib/sources/greenhouse/constants"
import { HACKER_NEWS_SOURCE_NAME } from "@/lib/sources/hackernews/constants"
import { HIMALAYAS_SOURCE_NAME } from "@/lib/sources/himalayas/constants"
import { createJobicyAdapter } from "@/lib/sources/jobicy/jobicy-adapter"
import { JOBICY_COUNT, JOBICY_SOURCE_NAME } from "@/lib/sources/jobicy/constants"
import jobicyPage from "@/lib/sources/jobicy/fixtures/jobs-page-1.json"
import type { JobSource, NormalizedJob } from "@/lib/sources/types"
import { asFetch, jsonResponse } from "@/test/http"
import { Prisma } from "@prisma/client"
import { INGESTION_TRANSACTION_TIMEOUT_MS } from "./constants"
import { runIngestion } from "./run-ingestion"
import { discoverBoards } from "@/lib/sources/board-discovery/discover-boards"

vi.mock("@/lib/sources/board-discovery/discover-boards", () => ({
  discoverBoards: vi.fn(async () => ({ checked: 0, verified: 0 })),
}))

vi.mock("@/lib/db/repositories/companies-repository", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/db/repositories/companies-repository")>()
  return {
    ...original,
    createCompaniesRepository: vi.fn(
      (db: Parameters<typeof original.createCompaniesRepository>[0]) => {
        const repository = original.createCompaniesRepository(db)
        return {
          ...repository,
          upsertManyBySlug: vi.fn(repository.upsertManyBySlug),
        }
      },
    ),
  }
})

const makeJob = (
  overrides: Partial<NormalizedJob> &
    Pick<NormalizedJob, "source" | "sourceJobId" | "title" | "url">,
): NormalizedJob => ({
  company: { name: "Acme Robotics", websiteUrl: "https://acme.example" },
  technologies: [],
  description: "React.js Next.js Jest TypeScript GraphQL Senior Remote LATAM",
  location: "Remote LATAM",
  remotePolicy: "remote",
  ...overrides,
})

describe("runIngestion", () => {
  it("keeps the ingestion result when discovery fails", async () => {
    const db = await createTestDb()
    const errors: string[] = []
    vi.mocked(discoverBoards).mockRejectedValueOnce(new Error("probe unavailable"))

    const result = await runIngestion({
      db,
      sources: [],
      logger: { info: () => {}, error: (message) => errors.push(message) },
    })

    expect(result).toMatchObject({ persistedJobs: 0, companiesUpdated: 0 })
    expect(errors).toContain("Board discovery failed: probe unavailable")
  })
  it("uses an ingestion-only ten-minute transaction timeout without overriding maxWait", async () => {
    const db = await createTestDb()
    const transaction = vi.spyOn(db, "$transaction")

    try {
      await runIngestion({ db, sources: [] })

      expect(INGESTION_TRANSACTION_TIMEOUT_MS).toBe(600_000)
      expect(transaction).toHaveBeenCalledExactlyOnceWith(expect.any(Function), {
        timeout: INGESTION_TRANSACTION_TIMEOUT_MS,
      })
      expect(await createIngestionRunsRepository(db).getLatestCompletedAt()).toBeInstanceOf(Date)
    } finally {
      transaction.mockRestore()
    }
  })

  it.each([
    {
      scenario: "last supplied safe website for a new company",
      existingWebsiteUrl: undefined,
      websiteUrls: [
        "https://first.example",
        "https://last.example",
        undefined,
        "javascript:alert(1)",
      ],
      expectedWebsiteUrl: "https://last.example",
    },
    {
      scenario: "last supplied safe website replacing a stored website",
      existingWebsiteUrl: "https://stored.example",
      websiteUrls: [
        "https://first.example",
        "https://last.example",
        undefined,
        "javascript:alert(1)",
      ],
      expectedWebsiteUrl: "https://last.example",
    },
    {
      scenario: "stored website when all supplied websites are missing or unsafe",
      existingWebsiteUrl: "https://stored.example",
      websiteUrls: [undefined, "javascript:alert(1)", "http://unsafe.example", undefined],
      expectedWebsiteUrl: "https://stored.example",
    },
    {
      scenario: "null website for a new company without a supplied safe website",
      existingWebsiteUrl: undefined,
      websiteUrls: [undefined, "javascript:alert(1)", "http://unsafe.example", undefined],
      expectedWebsiteUrl: null,
    },
  ])(
    "upserts once per normalized slug with last-job metadata and $scenario",
    async ({ existingWebsiteUrl, websiteUrls, expectedWebsiteUrl }) => {
      const db = await createTestDb()
      const companiesRepository = createCompaniesRepository(db)
      if (existingWebsiteUrl) {
        await companiesRepository.create({
          name: "Old Acme Robotics",
          slug: "acme-robotics",
          source: "old-source",
          websiteUrl: existingWebsiteUrl,
        })
      }
      const jobs = websiteUrls.map((websiteUrl, index) =>
        makeJob({
          source: index === websiteUrls.length - 1 ? "ashby" : "greenhouse",
          sourceJobId: String(index),
          title: `Senior React Engineer ${index}`,
          url: `https://example.com/jobs/${index}`,
          company: {
            name: ["Acme Robotics", "ACME-ROBOTICS", "acme robotics", " Acme / Robotics "][index]!,
            websiteUrl,
          },
        }),
      )
      jobs.push(
        makeJob({
          source: "ashby",
          sourceJobId: "consultancy",
          title: "Senior Frontend Engineer",
          url: "https://example.com/jobs/consultancy",
          company: { name: "BairesDev" },
        }),
      )
      vi.mocked(createCompaniesRepository).mockClear()

      const result = await runIngestion({
        db,
        sources: ["greenhouse", "ashby"].map((name) => ({
          name,
          fetchJobs: async () => ({
            jobs: jobs.filter((job) => job.source === name),
            complete: true,
          }),
        })),
      })

      expect(createCompaniesRepository).toHaveBeenCalledOnce()
      expect(vi.mocked(createCompaniesRepository).mock.calls[0]![0]).not.toBe(db)
      const transactionRepository = vi.mocked(createCompaniesRepository).mock.results[0]!.value
      // One statement for the batch, carrying one entry per distinct slug.
      expect.soft(transactionRepository.upsertManyBySlug).toHaveBeenCalledOnce()
      expect.soft(transactionRepository.upsertManyBySlug.mock.calls[0]![0]).toHaveLength(2)
      expect(result).toMatchObject({
        persistedJobs: jobs.length,
        companiesUpdated: 2,
      })
      const acme = await companiesRepository.findBySlug("acme-robotics")
      expect(acme).toMatchObject({
        id: expect.any(String),
        name: " Acme / Robotics ",
        source: "ashby",
        websiteUrl: expectedWebsiteUrl,
        kind: "product",
      })
      const consultancy = await companiesRepository.findBySlug("bairesdev")
      expect(consultancy).toMatchObject({
        id: expect.any(String),
        kind: "consultancy",
      })
      const jobsRepository = createJobsRepository(db)
      for (const job of jobs) {
        await expect(
          jobsRepository.findBySourceJobId(job.source, job.sourceJobId),
        ).resolves.toMatchObject({
          companyId: job.sourceJobId === "consultancy" ? consultancy!.id : acme!.id,
          isActive: true,
        })
      }
    },
  )

  it("continues when one source fails and persists successful jobs", async () => {
    const db = await createTestDb()
    const logs: string[] = []

    const healthy: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "1",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/1",
          }),
        ],
      }),
    }

    const broken: JobSource = {
      name: "ashby",
      fetchJobs: async () => {
        throw new Error("ashby unavailable")
      },
    }

    const existing = makeJob({
      source: broken.name,
      sourceJobId: "existing",
      title: "Senior React Engineer",
      url: "https://example.com/jobs/existing",
    })
    await runIngestion({
      db,
      sources: [
        {
          name: broken.name,
          fetchJobs: async () => ({ jobs: [existing], complete: true }),
        },
      ],
    })
    const jobsRepository = createJobsRepository(db)
    const before = await jobsRepository.findBySourceJobId(existing.source, existing.sourceJobId)

    const result = await runIngestion({
      db,
      sources: [broken, healthy],
      logger: {
        info: (message) => logs.push(message),
        error: (message) => logs.push(message),
      },
    })

    expect(result.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "ashby", error: "ashby unavailable" }),
        expect.objectContaining({ name: "greenhouse", fetched: 1 }),
      ]),
    )
    expect(result.persistedJobs).toBe(1)
    expect(logs.some((line) => line.includes("ashby failed"))).toBe(true)
    await expect(jobsRepository.findById(before!.id)).resolves.toEqual(before)
  })

  it("keeps partial source jobs and reports individual board failures", async () => {
    const db = await createTestDb()
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "1",
            title: "Senior React Engineer",
            url: "https://example.com/jobs/1",
          }),
        ],
        complete: false,
        failedBoards: [
          {
            board: "missing",
            status: 404,
            error: "Greenhouse request failed: 404",
          },
        ],
      }),
    }

    const result = await runIngestion({ db, sources: [source] })

    expect(result.sources[0]).toMatchObject({
      name: "greenhouse",
      fetched: 1,
      failedBoards: [{ board: "missing", status: 404 }],
    })
    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "1"),
    ).resolves.toMatchObject({ isActive: true })
  })

  it("retires an existing aggregator copy when a direct board job arrives on a later day", async () => {
    const db = await createTestDb()
    const aggregator = makeJob({
      source: "himalayas",
      sourceJobId: "older",
      title: "Senior React Engineer",
      url: "https://himalayas.app/jobs/older",
    })
    await runIngestion({
      db,
      sources: [
        {
          name: "himalayas",
          fetchJobs: async () => ({ jobs: [aggregator], complete: false }),
        },
      ],
    })
    const company = await createCompaniesRepository(db).findBySlug("acme-robotics")
    await createAtsBoardsRepository(db).insertVerified("greenhouse", "acme", company!.id)
    const direct = makeJob({
      source: "greenhouse",
      sourceJobId: "newer",
      title: "Senior React Engineer!",
      url: "https://boards.greenhouse.io/acme/jobs/newer",
    })

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({ jobs: [direct], complete: true }),
        },
      ],
    })

    const repository = createJobsRepository(db)
    await expect(repository.findBySourceJobId("himalayas", "older")).resolves.toMatchObject({
      isActive: false,
    })
    await expect(repository.findBySourceJobId("greenhouse", "newer")).resolves.toMatchObject({
      isActive: true,
    })
  })

  it("retires a Himalayas copy when a non-board source lists the role on a later day", async () => {
    const db = await createTestDb()
    await runIngestion({
      db,
      sources: [
        {
          name: "himalayas",
          fetchJobs: async () => ({
            complete: false,
            jobs: [
              makeJob({
                source: "himalayas",
                sourceJobId: "older",
                title: "Senior React Engineer",
                url: "https://himalayas.app/jobs/older",
              }),
            ],
          }),
        },
      ],
    })

    await runIngestion({
      db,
      sources: [
        {
          name: "getonbrd",
          fetchJobs: async () => ({
            complete: false,
            jobs: [
              makeJob({
                source: "getonbrd",
                sourceJobId: "newer",
                title: "Senior React Engineer",
                url: "https://www.getonbrd.com/jobs/newer",
              }),
            ],
          }),
        },
      ],
    })

    const repository = createJobsRepository(db)
    await expect(repository.findBySourceJobId("himalayas", "older")).resolves.toMatchObject({
      isActive: false,
    })
    await expect(repository.findBySourceJobId("getonbrd", "newer")).resolves.toMatchObject({
      isActive: true,
    })
  })

  it("removes only verified boards that return 404", async () => {
    const db = await createTestDb()
    const company = await createCompaniesRepository(db).create({
      name: "Acme Robotics",
      slug: "acme-robotics",
      source: "himalayas",
    })
    const boards = createAtsBoardsRepository(db)
    await boards.insertVerified("greenhouse", "missing", company.id)
    await boards.insertVerified("greenhouse", "temporary", company.id)

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({
            jobs: [],
            complete: false,
            failedBoards: [
              { board: "missing", status: 404, error: "404" },
              { board: "temporary", status: 503, error: "503" },
            ],
          }),
        },
      ],
    })

    expect((await boards.listVerified()).map(({ slug }) => slug)).toEqual(["temporary"])
  })

  it("records the ingestion completion time", async () => {
    const db = await createTestDb()
    const completedAt = new Date("2026-08-31T15:15:09.000Z")
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "1",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/1",
          }),
        ],
      }),
    }

    await runIngestion({
      db,
      sources: [source],
      completedAt: () => completedAt,
    })

    expect(await createIngestionRunsRepository(db).getLatestCompletedAt()).toEqual(completedAt)
  })

  it("records per-source metrics so sources can be compared", async () => {
    const db = await createTestDb()
    const now = new Date("2026-11-19T12:00:00.000Z")
    const postedAt = new Date("2026-11-18T12:00:00.000Z")
    const eligible = makeJob({
      source: "greenhouse",
      sourceJobId: "eligible",
      title: "Senior Frontend Engineer",
      url: "https://example.com/jobs/eligible",
      postedAt,
    })
    const onsite = makeJob({
      source: "greenhouse",
      sourceJobId: "onsite",
      title: "Senior Frontend Engineer, Office",
      url: "https://example.com/jobs/onsite",
      remotePolicy: "onsite",
      location: "Paris",
      description: "React.js Next.js Jest TypeScript Senior on-site in Paris",
    })
    const sources: JobSource[] = [
      {
        name: "greenhouse",
        fetchJobs: async () => ({ complete: true, jobs: [eligible, onsite] }),
      },
      {
        name: "himalayas",
        fetchJobs: async () => ({
          complete: false,
          jobs: [{ ...eligible, source: "himalayas", sourceJobId: "twin" }],
        }),
      },
      {
        name: "jobicy",
        fetchJobs: async () => {
          throw new Error("Jobicy request failed: 503")
        },
      },
    ]

    await runIngestion({ db, sources, now: () => now })

    const runs = await db.ingestionSourceRun.findMany({
      orderBy: { source: "asc" },
      select: {
        source: true,
        fetched: true,
        eligible: true,
        persisted: true,
        newJobs: true,
        changedJobs: true,
        unchangedJobs: true,
        medianAgeHours: true,
        error: true,
      },
    })
    expect(runs).toEqual([
      {
        source: "greenhouse",
        fetched: 2,
        eligible: 1,
        persisted: 1,
        newJobs: 1,
        changedJobs: 1,
        unchangedJobs: 0,
        medianAgeHours: 24,
        error: null,
      },
      {
        source: "himalayas",
        fetched: 1,
        eligible: 1,
        persisted: 0,
        newJobs: 0,
        changedJobs: 0,
        unchangedJobs: 0,
        medianAgeHours: 24,
        error: null,
      },
      {
        source: "jobicy",
        fetched: 0,
        eligible: 0,
        persisted: 0,
        newJobs: 0,
        changedJobs: 0,
        unchangedJobs: 0,
        medianAgeHours: null,
        error: "Jobicy request failed: 503",
      },
    ])
  })

  it("treats a null content hash as changed and a repeat as unchanged", async () => {
    const db = await createTestDb()
    const source: JobSource = {
      name: GREENHOUSE_SOURCE_NAME,
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: GREENHOUSE_SOURCE_NAME,
            sourceJobId: "same",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/same",
          }),
        ],
      }),
    }
    const completedAt = (day: string) => () => new Date(`${day}T00:00:00.000Z`)
    await runIngestion({
      db,
      sources: [source],
      completedAt: completedAt("2026-12-01"),
    })
    await db.job.updateMany({ data: { contentHash: null } })
    await runIngestion({
      db,
      sources: [source],
      completedAt: completedAt("2026-12-02"),
    })
    await runIngestion({
      db,
      sources: [source],
      completedAt: completedAt("2026-12-03"),
    })

    const runs = await db.ingestionRun.findMany({
      orderBy: { completedAt: "asc" },
      select: { id: true },
    })
    const counts = await Promise.all(
      runs.map((run) =>
        db.ingestionSourceRun.findFirst({
          where: { runId: run.id },
          select: { changedJobs: true, unchangedJobs: true },
        }),
      ),
    )
    expect(counts).toEqual([
      { changedJobs: 1, unchangedJobs: 0 },
      { changedJobs: 1, unchangedJobs: 0 },
      { changedJobs: 0, unchangedJobs: 1 },
    ])
  })

  it("keeps hybrid and on-site roles only in Brazil, without feeding hiring signals", async () => {
    const db = await createTestDb()
    const brazilHybrid = makeJob({
      source: "greenhouse",
      sourceJobId: "br-hybrid",
      title: "Senior Frontend Engineer",
      url: "https://example.com/jobs/br-hybrid",
      location: "Osasco, Sao Paulo, Brazil",
      remotePolicy: "hybrid",
      description: "React.js Next.js Jest TypeScript Senior hybrid in Osasco",
    })
    const brazilOnsite = makeJob({
      source: "greenhouse",
      sourceJobId: "br-onsite",
      title: "Senior Backend Engineer",
      url: "https://example.com/jobs/br-onsite",
      location: "São Paulo, Brazil",
      remotePolicy: "onsite",
      description: "React.js Next.js Jest Node.js TypeScript Senior on-site in São Paulo",
    })
    const berlinHybrid = makeJob({
      source: "greenhouse",
      sourceJobId: "de-hybrid",
      title: "Staff Frontend Engineer",
      url: "https://example.com/jobs/de-hybrid",
      location: "Berlin, Germany",
      remotePolicy: "hybrid",
      description: "React.js Next.js Jest TypeScript Staff hybrid in Berlin",
    })

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({
            complete: true,
            jobs: [brazilHybrid, brazilOnsite, berlinHybrid],
          }),
        },
      ],
    })

    const repository = createJobsRepository(db)
    await expect(repository.findBySourceJobId("greenhouse", "br-hybrid")).resolves.toMatchObject({
      isActive: true,
      remotePolicy: "hybrid",
    })
    await expect(repository.findBySourceJobId("greenhouse", "br-onsite")).resolves.toMatchObject({
      isActive: true,
      remotePolicy: "onsite",
    })
    await expect(repository.findBySourceJobId("greenhouse", "de-hybrid")).resolves.toBeNull()
    const company = await createCompaniesRepository(db).findBySlug("acme-robotics")
    expect(await createHiringSignalsRepository(db).listByCompanyIds([company!.id])).toEqual([])
  })

  it("stores a Brazilian role that names no work model as on-site", async () => {
    const db = await createTestDb()
    const unknownBrazil = makeJob({
      source: "greenhouse",
      sourceJobId: "br-unknown",
      title: "Senior Frontend Engineer",
      url: "https://example.com/jobs/br-unknown",
      location: "Osasco, Sao Paulo, Brazil",
      remotePolicy: undefined,
      description: "React.js Next.js Jest TypeScript Senior frontend",
    })
    const unknownBerlin = makeJob({
      source: "greenhouse",
      sourceJobId: "de-unknown",
      title: "Senior Frontend Engineer",
      url: "https://example.com/jobs/de-unknown",
      location: "Berlin, Germany",
      remotePolicy: undefined,
      description: "React.js Next.js Jest TypeScript Senior frontend",
    })

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({
            complete: true,
            jobs: [unknownBrazil, unknownBerlin],
          }),
        },
      ],
    })

    const repository = createJobsRepository(db)
    await expect(repository.findBySourceJobId("greenhouse", "br-unknown")).resolves.toMatchObject({
      isActive: true,
      remotePolicy: "onsite",
    })
    await expect(repository.findBySourceJobId("greenhouse", "de-unknown")).resolves.toBeNull()
  })

  it("scores an unstated Brazilian role like the on-site role it is filed as", async () => {
    const db = await createTestDb()
    const base = {
      source: "greenhouse",
      title: "Senior Frontend Engineer",
      location: "Osasco, Sao Paulo, Brazil",
      description: "React.js Next.js Jest TypeScript Senior frontend",
    }

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({
            complete: true,
            jobs: [
              makeJob({
                ...base,
                sourceJobId: "stated",
                url: "https://example.com/jobs/stated",
                remotePolicy: "onsite",
              }),
              makeJob({
                ...base,
                sourceJobId: "unstated",
                url: "https://example.com/jobs/unstated",
                remotePolicy: undefined,
              }),
            ],
          }),
        },
      ],
    })

    const repository = createJobsRepository(db)
    const stated = await repository.findBySourceJobId("greenhouse", "stated")
    const unstated = await repository.findBySourceJobId("greenhouse", "unstated")
    expect(unstated?.remotePolicy).toBe("onsite")
    expect(unstated?.score).toBe(stated?.score)
  })

  it("is idempotent across duplicate executions", async () => {
    const db = await createTestDb()
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "42",
            title: "Senior React Engineer",
            url: "https://example.com/jobs/42",
          }),
        ],
      }),
    }

    await runIngestion({ db, sources: [source] })
    await runIngestion({ db, sources: [source] })

    const jobs = await createJobsRepository(db).listActiveByScore()
    expect(jobs).toHaveLength(1)
    expect(jobs[0]?.sourceJobId).toBe("42")
  })

  it("applies adapter-provided seniority before scoring", async () => {
    const db = await createTestDb()
    const job = makeJob({
      source: "frontendbr",
      sourceJobId: "8542",
      title: "Desenvolvedor Frontend",
      url: "https://github.com/frontendbr/vagas/issues/8542",
      description: "React.js Next.js Jest e TypeScript",
      location: "Remoto",
      seniority: "senior",
    })
    const source: JobSource = {
      name: "frontendbr",
      fetchJobs: async () => ({ jobs: [job], complete: true }),
    }

    await runIngestion({ db, sources: [source] })

    const persisted = await createJobsRepository(db).findBySourceJobId("frontendbr", "8542")
    expect(persisted).toMatchObject({ seniority: "senior" })
    expect(persisted?.score).toBe(scoreJob(job).score)
    expect(persisted!.score).toBeGreaterThan(
      scoreJob({
        title: job.title,
        description: job.description,
        location: job.location,
        remotePolicy: job.remotePolicy,
        technologies: job.technologies,
      }).score,
    )
  })

  it("stores a post shared by two vagas repositories once, with its original link", async () => {
    const db = await createTestDb()
    const sources = ["frontendbr", "react-brasil"].map((name): JobSource => {
      const job = makeJob({
        source: name,
        sourceJobId: "1",
        title: "Senior React Engineer",
        url: `https://github.com/${name}/vagas/issues/1`,
      })
      return { name, fetchJobs: async () => ({ jobs: [job], complete: true }) }
    })

    await runIngestion({ db, sources })

    const jobs = await createJobsRepository(db).listActiveByScore()
    expect(jobs.map((job) => job.url)).toEqual(["https://github.com/frontendbr/vagas/issues/1"])
  })

  it("persists a Cloud & Ops role with its platform focus", async () => {
    const db = await createTestDb()
    const job = makeJob({
      source: "frontendbr",
      sourceJobId: "9001",
      url: "https://github.com/frontendbr/vagas/issues/9001",
      title: "Senior DevOps Engineer",
      description: "AWS, Kubernetes, and Terraform. Remote LATAM.",
    })
    const source: JobSource = {
      name: "frontendbr",
      fetchJobs: async () => ({ jobs: [job], complete: true }),
    }

    await runIngestion({ db, sources: [source] })

    const persisted = await createJobsRepository(db).findBySourceJobId("frontendbr", "9001")
    expect(persisted?.roleFocus).toContain("platform")
    expect(persisted?.technologies).toEqual(
      expect.arrayContaining(["AWS", "Kubernetes", "Terraform"]),
    )
  })

  it("preserves a still-valid job beyond the rolling feed limit", async () => {
    const db = await createTestDb()
    const now = new Date("2026-09-09T12:00:00.000Z")
    const records = Array.from({ length: JOBICY_COUNT + 1 }, (_, index) => ({
      ...jobicyPage.jobs[0],
      id: jobicyPage.jobs[0].id + index,
      url: `${jobicyPage.jobs[0].url}/${index}`,
      jobTitle: `Senior Frontend Engineer ${index}`,
      jobDescription: "React.js Next.js Jest TypeScript GraphQL Senior Remote LATAM",
      pubDate: now.toISOString(),
    }))
    let offset = 0
    const source = createJobicyAdapter({
      fetch: asFetch(async () =>
        jsonResponse({ jobs: records.slice(offset, offset + JOBICY_COUNT) }),
      ),
    })

    await runIngestion({ db, sources: [source], now: () => now })
    const jobsRepository = createJobsRepository(db)
    const before = await jobsRepository.findBySourceJobId(
      JOBICY_SOURCE_NAME,
      String(records[0]!.id),
    )
    expect(before).toMatchObject({ isActive: true })

    offset = 1
    const result = await runIngestion({
      db,
      sources: [source],
      now: () => now,
    })

    expect(result.persistedJobs).toBe(JOBICY_COUNT)
    await expect(jobsRepository.findById(before!.id)).resolves.toEqual(before)
    await expect(jobsRepository.listActiveByScore()).resolves.toHaveLength(JOBICY_COUNT + 1)

    offset = records.length
    await runIngestion({ db, sources: [source], now: () => now })
    await expect(jobsRepository.findById(before!.id)).resolves.toEqual(before)
    await expect(jobsRepository.listActiveByScore()).resolves.toHaveLength(JOBICY_COUNT + 1)
  })

  it("deactivates jobs missing from a complete source snapshot", async () => {
    const db = await createTestDb()
    let includeOldJob = true
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "current",
            title: "Senior React Engineer",
            url: "https://example.com/jobs/current",
          }),
          ...(includeOldJob
            ? [
                makeJob({
                  source: "greenhouse",
                  sourceJobId: "old",
                  title: "Frontend Engineer",
                  url: "https://example.com/jobs/old",
                }),
              ]
            : []),
        ],
      }),
    }

    await runIngestion({ db, sources: [source] })
    includeOldJob = false
    await runIngestion({ db, sources: [source] })

    const jobs = await createJobsRepository(db).listByCompanyId(
      (await createJobsRepository(db).findBySourceJobId("greenhouse", "current"))!.companyId,
    )
    expect(jobs.find((job) => job.sourceJobId === "old")?.isActive).toBe(false)
    expect(jobs.find((job) => job.sourceJobId === "current")?.isActive).toBe(true)

    await runIngestion({
      db,
      sources: [
        {
          name: source.name,
          fetchJobs: async () => ({ jobs: [], complete: true }),
        },
      ],
    })
    await expect(createJobsRepository(db).listActiveByScore()).resolves.toHaveLength(0)
  })

  it.each([
    { reason: "onsite", change: { remotePolicy: "onsite" } },
    { reason: "unrelated", change: { title: "Sales Representative" } },
    {
      reason: "old",
      change: { postedAt: new Date("2026-08-01T12:00:00.000Z") },
    },
    { reason: "unsafe URL", change: { url: "javascript:alert(1)" } },
  ])(
    "retires explicitly observed $reason jobs from a partial feed but preserves absent jobs",
    async ({ change }) => {
      const db = await createTestDb()
      const now = new Date("2026-09-09T12:00:00.000Z")
      const observedJob = makeJob({
        source: HACKER_NEWS_SOURCE_NAME,
        sourceJobId: "observed",
        title: "Senior Frontend Engineer",
        url: "https://example.com/jobs/observed",
        postedAt: now,
      })
      const absentJob = makeJob({
        source: observedJob.source,
        sourceJobId: "absent",
        title: "Senior React Engineer",
        url: "https://example.com/jobs/absent",
        postedAt: now,
      })
      let jobs = [observedJob, absentJob]
      const source: JobSource = {
        name: observedJob.source,
        fetchJobs: async () => ({ jobs, complete: false }),
      }

      await runIngestion({ db, sources: [source], now: () => now })
      const jobsRepository = createJobsRepository(db)
      const observed = await jobsRepository.findBySourceJobId(
        observedJob.source,
        observedJob.sourceJobId,
      )
      const absent = await jobsRepository.findBySourceJobId(absentJob.source, absentJob.sourceJobId)
      expect(observed).toMatchObject({ isActive: true })
      expect(absent).toMatchObject({ isActive: true })

      jobs = [{ ...observedJob, ...change }]
      const result = await runIngestion({
        db,
        sources: [source],
        now: () => now,
      })

      await expect(jobsRepository.findById(observed!.id)).resolves.toMatchObject({
        isActive: false,
      })
      await expect(jobsRepository.findById(absent!.id)).resolves.toEqual(absent)
      await expect(jobsRepository.listSitemapJobs(now)).resolves.toEqual([{ id: absent!.id }])
      expect(result).toMatchObject({ persistedJobs: 0, companiesUpdated: 1 })
    },
  )

  it.each([true, false])(
    "deactivates a fetched duplicate when source completeness is %s",
    async (complete) => {
      const db = await createTestDb()
      const shared = {
        title: "Senior Frontend Engineer",
        url: "https://example.com/jobs/shared",
      }
      const ashbyJob = makeJob({
        ...shared,
        source: "ashby",
        sourceJobId: "ashby-1",
      })
      const absentJob = makeJob({
        source: ashbyJob.source,
        sourceJobId: "absent",
        title: "Senior React Engineer",
        url: "https://example.com/jobs/absent",
      })

      await runIngestion({
        db,
        sources: [
          {
            name: "ashby",
            fetchJobs: async () => ({ jobs: [ashbyJob, absentJob], complete }),
          },
        ],
      })
      await runIngestion({
        db,
        sources: [
          {
            name: "greenhouse",
            fetchJobs: async () => ({
              complete,
              jobs: [
                makeJob({
                  ...shared,
                  source: "greenhouse",
                  sourceJobId: "greenhouse-1",
                }),
              ],
            }),
          },
          {
            name: "ashby",
            fetchJobs: async () => ({ jobs: [ashbyJob], complete }),
          },
        ],
      })

      const jobsRepository = createJobsRepository(db)
      await expect(jobsRepository.findBySourceJobId("ashby", "ashby-1")).resolves.toMatchObject({
        isActive: false,
      })
      await expect(
        jobsRepository.findBySourceJobId("greenhouse", "greenhouse-1"),
      ).resolves.toMatchObject({ isActive: true })
      await expect(
        jobsRepository.findBySourceJobId(absentJob.source, absentJob.sourceJobId),
      ).resolves.toMatchObject({ isActive: !complete })
    },
  )

  it("stores active job URL evidence on generated hiring signals", async () => {
    const db = await createTestDb()
    const jobs = ["1", "2", "3"].map((sourceJobId) =>
      makeJob({
        source: "greenhouse",
        sourceJobId,
        title: `Senior React Engineer ${sourceJobId}`,
        url: `https://example.com/jobs/${sourceJobId}`,
      }),
    )

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({ jobs, complete: true }),
        },
      ],
    })

    const company = await createCompaniesRepository(db).findBySlug("acme-robotics")
    const signals = await createHiringSignalsRepository(db).listByCompanyId(company!.id)
    expect(signals.length).toBeGreaterThan(0)
    const signalsWithEvidence = signals.filter((signal) => signal.sourceUrl)
    expect(signalsWithEvidence.length).toBeGreaterThan(0)
    expect(
      signalsWithEvidence.every((signal) => jobs.some((job) => job.url === signal.sourceUrl)),
    ).toBe(true)
  })

  it("rolls back all persistence when signal replacement fails", async () => {
    const db = await createTestDb()
    let generation = "old"
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: Array.from({ length: generation === "old" ? 3 : 7 }, (_, index) =>
          makeJob({
            source: "greenhouse",
            sourceJobId: `${generation}-${index + 1}`,
            title: `Senior React Engineer ${index + 1}`,
            url: `https://example.com/jobs/${generation}-${index + 1}`,
          }),
        ),
      }),
    }

    await runIngestion({ db, sources: [source] })
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const signalsRepository = createHiringSignalsRepository(db)
    const companyBefore = await companiesRepository.findBySlug("acme-robotics")
    const signalsBefore = await signalsRepository.listByCompanyId(companyBefore!.id)

    await db.$executeRaw(Prisma.sql`
      create function reject_hiring_score() returns trigger as $$
      begin
        raise exception 'injected company score failure';
      end;
      $$ language plpgsql
    `)
    await db.$executeRaw(Prisma.sql`
      create trigger reject_hiring_score_update
      before update of hiring_score on companies
      for each row
      when (new.hiring_score <> old.hiring_score)
      execute function reject_hiring_score()
    `)
    generation = "new"

    await expect(runIngestion({ db, sources: [source] })).rejects.toThrow(
      "injected company score failure",
    )

    await expect(jobsRepository.findBySourceJobId("greenhouse", "new-1")).resolves.toBeNull()
    await expect(jobsRepository.findBySourceJobId("greenhouse", "old-1")).resolves.toMatchObject({
      isActive: true,
    })
    await expect(companiesRepository.findBySlug("acme-robotics")).resolves.toMatchObject({
      hiringScore: companyBefore!.hiringScore,
    })
    await expect(signalsRepository.listByCompanyId(companyBefore!.id)).resolves.toEqual(
      signalsBefore,
    )
  })

  it("skips non-remote jobs", async () => {
    const db = await createTestDb()
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "hybrid-1",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/hybrid-1",
            remotePolicy: "hybrid",
          }),
          makeJob({
            source: "greenhouse",
            sourceJobId: "remote-1",
            title: "Senior React Engineer",
            url: "https://example.com/jobs/remote-1",
            remotePolicy: "remote",
          }),
        ],
      }),
    }

    const result = await runIngestion({ db, sources: [source] })

    expect(result.persistedJobs).toBe(1)
    expect(result.sources).toEqual([{ name: "greenhouse", fetched: 2, persisted: 1 }])
    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "hybrid-1"),
    ).resolves.toBeNull()
    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "remote-1"),
    ).resolves.toMatchObject({ isActive: true, remotePolicy: "remote" })
  })

  it("tags countries only from the explicit location, not the description", async () => {
    const db = await createTestDb()
    const location = "Pakistan"
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "pk-1",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/pk-1",
            location,
            description:
              "Senior React.js engineer with TypeScript, Next.js and Jest. Remote. Our worldwide customers span Brazil, Latin America, and the United States.",
          }),
        ],
      }),
    }

    await runIngestion({ db, sources: [source] })

    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "pk-1"),
    ).resolves.toMatchObject({ countries: [location.toLowerCase()] })
  })

  it("skips Sales Representative and other unrelated roles", async () => {
    const db = await createTestDb()
    const source: JobSource = {
      name: "greenhouse",
      fetchJobs: async () => ({
        complete: true,
        jobs: [
          makeJob({
            source: "greenhouse",
            sourceJobId: "sales-1",
            title: "Sales Representative",
            url: "https://example.com/jobs/sales-1",
            description: "Sell our React product",
          }),
          makeJob({
            source: "greenhouse",
            sourceJobId: "eng-1",
            title: "Senior Frontend Engineer",
            url: "https://example.com/jobs/eng-1",
          }),
        ],
      }),
    }

    const result = await runIngestion({ db, sources: [source] })

    expect(result.persistedJobs).toBe(1)
    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "sales-1"),
    ).resolves.toBeNull()
    await expect(
      createJobsRepository(db).findBySourceJobId("greenhouse", "eng-1"),
    ).resolves.toMatchObject({ isActive: true, geographies: ["latam"] })
  })

  it("purges inactive jobs past the retention window", async () => {
    const db = await createTestDb()
    const now = new Date("2026-08-31T12:00:00.000Z")
    const jobsRepository = createJobsRepository(db)
    const company = await createCompaniesRepository(db).create({
      name: "Acme Robotics",
      slug: "acme-robotics",
      source: "greenhouse",
    })

    const expired = await jobsRepository.create({
      companyId: company.id,
      source: "greenhouse",
      sourceJobId: "expired",
      title: "Senior Frontend Engineer",
      url: "https://example.com/jobs/expired",
      technologies: ["React"],
      score: 50,
      postedAt: new Date(now.getTime() - JOB_RETENTION_MS - 1),
      isActive: false,
    })

    await runIngestion({
      db,
      now: () => now,
      sources: [
        {
          name: expired.source,
          fetchJobs: async () => ({ jobs: [], complete: false }),
        },
      ],
    })

    await expect(jobsRepository.findById(expired.id)).resolves.toBeNull()
  })

  it.each([true, false])(
    "expires aged jobs during a partial fetch with postedAt present: %s",
    async (hasPostedAt) => {
      const db = await createTestDb()
      const now = new Date("2026-08-31T12:00:00.000Z")
      const jobsRepository = createJobsRepository(db)

      await runIngestion({
        db,
        now: () => now,
        sources: [
          {
            name: "greenhouse",
            fetchJobs: async () => ({
              complete: false,
              jobs: [
                makeJob({
                  source: "greenhouse",
                  sourceJobId: "stale",
                  title: "Senior Frontend Engineer",
                  url: "https://example.com/jobs/stale",
                  postedAt: new Date("2026-03-01T12:00:00.000Z"),
                }),
                makeJob({
                  source: "greenhouse",
                  sourceJobId: "fresh",
                  title: "Senior React Engineer",
                  url: "https://example.com/jobs/fresh",
                  postedAt: new Date("2026-08-20T12:00:00.000Z"),
                }),
              ],
            }),
          },
        ],
      })

      await expect(jobsRepository.findBySourceJobId("greenhouse", "stale")).resolves.toBeNull()
      await expect(jobsRepository.findBySourceJobId("greenhouse", "fresh")).resolves.toMatchObject({
        isActive: true,
      })

      const company = await createCompaniesRepository(db).findBySlug("acme-robotics")
      await jobsRepository.create({
        companyId: company!.id,
        source: "greenhouse",
        sourceJobId: "aging",
        title: "Senior Frontend Engineer",
        url: "https://example.com/jobs/aging",
        technologies: ["React"],
        geographies: ["latam"],
        score: 50,
        postedAt: hasPostedAt ? new Date("2026-07-20T12:00:00.000Z") : undefined,
        firstSeenAt: new Date("2026-07-20T12:00:00.000Z"),
        isActive: true,
      })

      await runIngestion({
        db,
        now: () => now,
        sources: [
          {
            name: "greenhouse",
            fetchJobs: async () => ({
              complete: false,
              jobs: [
                makeJob({
                  source: "greenhouse",
                  sourceJobId: "fresh",
                  title: "Senior React Engineer",
                  url: "https://example.com/jobs/fresh",
                  postedAt: new Date("2026-08-20T12:00:00.000Z"),
                }),
              ],
            }),
          },
        ],
      })

      await expect(jobsRepository.findBySourceJobId("greenhouse", "aging")).resolves.toMatchObject({
        isActive: false,
      })
    },
  )

  it("labels known consultancies on upsert", async () => {
    const db = await createTestDb()

    await runIngestion({
      db,
      sources: [
        {
          name: "greenhouse",
          fetchJobs: async () => ({
            complete: true,
            jobs: [
              makeJob({
                source: "greenhouse",
                sourceJobId: "1",
                title: "Senior Frontend Engineer",
                url: "https://example.com/jobs/1",
                company: {
                  name: "BairesDev",
                  websiteUrl: "https://bairesdev.example",
                },
              }),
            ],
          }),
        },
      ],
    })

    await expect(createCompaniesRepository(db).findBySlug("bairesdev")).resolves.toMatchObject({
      kind: "consultancy",
    })
  })

  it("keeps one Himalayas job per opening across per-country copies and later runs", async () => {
    const db = await createTestDb()
    const now = new Date("2026-09-09T12:00:00.000Z")
    const copy = (country: string, postedAt = "2026-09-08T10:00:00.000Z") =>
      makeJob({
        source: HIMALAYAS_SOURCE_NAME,
        sourceJobId: country,
        title: "Senior React Engineer",
        url: `https://example.com/jobs/${country}`,
        location: country,
        countries: [country],
        postedAt: new Date(postedAt),
      })
    const ingest = (jobs: NormalizedJob[]) =>
      runIngestion({
        db,
        now: () => now,
        sources: [
          { name: HIMALAYAS_SOURCE_NAME, fetchJobs: async () => ({ jobs, complete: false }) },
        ],
      })
    const jobsRepository = createJobsRepository(db)
    const active = () => jobsRepository.listActiveByScore({ now })
    const otherDay = copy("Chile", "2026-09-07T10:00:00.000Z")

    await ingest([copy("Spain"), copy("Portugal"), otherDay])
    const first = await active()
    expect(first.map((job) => job.sourceJobId).sort()).toEqual(["Chile", "Portugal"])
    const kept = first.find((job) => job.sourceJobId === "Portugal")!
    expect(kept).toMatchObject({
      countries: ["portugal", "spain"],
      location: "Portugal, Spain",
    })

    // A later run that sees only a copy it never stored must not replace the kept job.
    await ingest([copy("Georgia")])
    await ingest([copy("Georgia")])

    await expect(
      db.ingestionSourceRun.findMany({ where: { newJobs: { gt: 0 } } }),
    ).resolves.toHaveLength(1)

    const later = await active()
    expect(later.map((job) => job.sourceJobId).sort()).toEqual(["Chile", "Portugal"])
    expect(later.find((job) => job.id === kept.id)).toMatchObject({
      countries: ["georgia", "portugal", "spain"],
      location: "Georgia, Portugal, Spain",
    })
  })

  it("deletes stored Himalayas copies and unlisted jobs a partial feed no longer lists", async () => {
    const db = await createTestDb()
    const now = new Date("2026-09-09T12:00:00.000Z")
    const company = await createCompaniesRepository(db).create({
      name: "Acme Robotics",
      slug: "acme-robotics",
      source: HIMALAYAS_SOURCE_NAME,
    })
    const jobsRepository = createJobsRepository(db)
    const store = (sourceJobId: string, title: string, roleFocus: string[]) =>
      jobsRepository.create({
        companyId: company.id,
        source: HIMALAYAS_SOURCE_NAME,
        sourceJobId,
        title,
        url: `https://example.com/jobs/${sourceJobId}`,
        location: sourceJobId,
        remotePolicy: "remote",
        countries: [sourceJobId],
        roleFocus,
        postedAt: new Date("2026-09-08T10:00:00.000Z"),
        firstSeenAt: new Date("2026-09-08T12:00:00.000Z"),
      })
    await store("spain", "Senior React Engineer", ["react"])
    await store("portugal", "Senior React Engineer", ["react"])
    await store("chile", "Account Executive", [])

    await runIngestion({
      db,
      now: () => now,
      sources: [
        { name: HIMALAYAS_SOURCE_NAME, fetchJobs: async () => ({ jobs: [], complete: false }) },
      ],
    })

    await expect(jobsRepository.listActiveByScore({ now })).resolves.toMatchObject([
      { sourceJobId: "portugal", countries: ["portugal", "spain"], location: "portugal, spain" },
    ])
    await expect(db.job.findMany()).resolves.toHaveLength(1)
  })

  it("leaves Himalayas copies untouched in a cleanup dry run", async () => {
    const db = await createTestDb()
    const messages: string[] = []
    const copy = (country: string) =>
      makeJob({
        source: HIMALAYAS_SOURCE_NAME,
        sourceJobId: country,
        title: "Senior React Engineer",
        url: `https://example.com/jobs/${country}`,
        postedAt: new Date("2026-09-08T10:00:00.000Z"),
      })
    const ingest = (country: string) =>
      runIngestion({
        db,
        now: () => new Date("2026-09-09T12:00:00.000Z"),
        cleanupDryRun: true,
        logger: { info: (message) => messages.push(message), error: () => {} },
        sources: [
          {
            name: HIMALAYAS_SOURCE_NAME,
            fetchJobs: async () => ({ jobs: [copy(country)], complete: false }),
          },
        ],
      })

    await ingest("Spain")
    await ingest("Portugal")

    expect(messages).toContain("Cleanup dry run: would delete 1 Himalayas country copies")
    await expect(db.job.findMany({ where: { isActive: true } })).resolves.toHaveLength(2)
  })

  it("finishes the ingest when the cleanup fails", async () => {
    const db = await createTestDb()
    const errors: string[] = []
    vi.spyOn(db.job, "findMany").mockRejectedValueOnce(new Error("statement timeout"))

    await runIngestion({
      db,
      sources: [],
      logger: { info: () => {}, error: (message) => errors.push(message) },
    })

    expect(errors).toContain("Cleanup of unlisted jobs failed: statement timeout")
    await expect(createIngestionRunsRepository(db).getLatestCompletedAt()).resolves.toBeInstanceOf(
      Date,
    )
  })

  it("stores lane and software jobs, drops the rest, and retires a stored job that left", async () => {
    const db = await createTestDb()
    const lane = makeJob({
      source: "greenhouse",
      sourceJobId: "react",
      title: "Senior React Engineer",
      url: "https://example.com/jobs/react",
    })
    const backend = makeJob({
      source: "greenhouse",
      sourceJobId: "backend",
      title: "Senior Backend NodeJS Engineer",
      url: "https://example.com/jobs/backend",
      description: "Node.js PostgreSQL",
    })
    const sales = makeJob({
      source: "greenhouse",
      sourceJobId: "sales",
      title: "Account Executive",
      url: "https://example.com/jobs/sales",
      description: "Own the sales pipeline and close deals",
    })
    // Passes the unrelated-role gate, but has neither a lane nor a software signal.
    const unlisted = makeJob({
      source: "greenhouse",
      sourceJobId: "writer",
      title: "Technical Writer",
      url: "https://example.com/jobs/writer",
      description: "Write product documentation",
    })
    const ingest = (jobs: NormalizedJob[]) =>
      runIngestion({
        db,
        sources: [{ name: "greenhouse", fetchJobs: async () => ({ jobs, complete: false }) }],
      })
    const jobsRepository = createJobsRepository(db)

    await ingest([lane, backend, sales, unlisted])

    await expect(jobsRepository.findBySourceJobId("greenhouse", "sales")).resolves.toBeNull()
    await expect(jobsRepository.findBySourceJobId("greenhouse", "writer")).resolves.toBeNull()
    await ingest([{ ...lane, title: unlisted.title, description: unlisted.description }])
    await expect(jobsRepository.findBySourceJobId("greenhouse", "react")).resolves.toMatchObject({
      isActive: false,
    })
    await expect(jobsRepository.findBySourceJobId("greenhouse", "backend")).resolves.toMatchObject({
      isActive: true,
      roleFocus: ["backend", "software"],
    })
    // The quality gate compares `eligible`, which the lane rule must not move.
    await expect(
      db.ingestionSourceRun.findFirst({ orderBy: { eligible: "desc" } }),
    ).resolves.toMatchObject({ eligible: 3, persisted: 2 })
  })
})
