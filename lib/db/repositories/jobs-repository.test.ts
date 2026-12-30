import {
  AI_ROLE_FOCUS,
  DATA_ANNOTATION_ROLE_FOCUS,
  FORWARD_DEPLOYED_ROLE_FOCUS,
  MOBILE_ROLE_FOCUS,
  PLATFORM_ROLE_FOCUS,
  PRODUCT_ROLE_FOCUS,
  RECRUITING_ROLE_FOCUS,
  REACT_ROLE_FOCUS,
  SOFTWARE_ROLE_FOCUS,
} from "@/lib/classification/constants"
import {
  JOB_FOCUS_AI,
  JOB_FOCUS_CLOUD_OPS,
  JOB_FOCUS_DATA_ANNOTATION,
  JOB_FOCUS_ENGINEERING,
  JOB_FOCUS_FILTER_OPTIONS,
  JOB_FOCUS_FORWARD_DEPLOYED,
  JOB_FOCUS_MOBILE,
  JOB_FOCUS_PRODUCT,
  JOB_FOCUS_RECRUITING,
  JOB_MAX_AGE_MS,
  JOB_RETENTION_MS,
} from "@/lib/jobs/constants"
import { createCompaniesRepository } from "./companies-repository"
import { createAtsBoardsRepository } from "./ats-boards-repository"
import { JOB_UPSERT_BATCH_SIZE } from "./constants"
import { createJobsRepository } from "./jobs-repository"
import { createTestDb } from "../test/create-test-db"
import { TEST_COMPANY, TEST_JOB } from "./test-fixtures"

const MISSING_JOB_ID = "00000000-0000-4000-8000-000000000000"

describe("createJobsRepository", () => {
  it("merges wide Himalayas country lists without spilling a cartesian product", async () => {
    const db = await createTestDb()
    const jobsRepository = createJobsRepository(db)
    const company = await createCompaniesRepository(db).create(TEST_COMPANY)
    const countries = Array.from({ length: 200 }, (_, index) => `country-${index + 100}`)
    for (const sourceJobId of ["first", "second"]) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        source: "himalayas",
        sourceJobId,
        location: countries.join(", "),
        countries,
        geographies: [],
        technologies: [],
        postedAt: new Date("2026-09-08T10:00:00.000Z"),
      })
    }
    await db.$executeRawUnsafe("SET temp_file_limit = '1MB'")
    await db.$executeRawUnsafe("SET work_mem = '1MB'")

    await expect(jobsRepository.mergeHimalayasCountryCopies()).resolves.toHaveLength(1)
    await expect(db.job.findMany()).resolves.toMatchObject([
      { location: countries.join(", "), countries, geographies: [] },
    ])
  })

  it("supports create, read, update, deactivate, and delete", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)

    const created = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })

    expect(created).toMatchObject({
      companyId: company.id,
      source: TEST_JOB.source,
      sourceJobId: TEST_JOB.sourceJobId,
      title: TEST_JOB.title,
      url: TEST_JOB.url,
      location: TEST_JOB.location,
      remotePolicy: TEST_JOB.remotePolicy,
      technologies: [...TEST_JOB.technologies],
      seniority: TEST_JOB.seniority,
      score: TEST_JOB.score,
      isActive: true,
    })

    await expect(jobsRepository.findById(created.id)).resolves.toEqual(created)
    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, TEST_JOB.sourceJobId),
    ).resolves.toEqual(created)
    await expect(jobsRepository.listByCompanyId(company.id)).resolves.toEqual([created])

    const scored = await jobsRepository.updateScore(created.id, 95)
    expect(scored?.score).toBe(95)

    const deactivated = await jobsRepository.deactivate(created.id)
    expect(deactivated?.isActive).toBe(false)

    await expect(jobsRepository.deleteById(created.id)).resolves.toBe(true)
    await expect(jobsRepository.findById(created.id)).resolves.toBeNull()
  })

  it("counts each original-listing click and keeps that count across ingest", async () => {
    const db = await createTestDb()
    const company = await createCompaniesRepository(db).create(TEST_COMPANY)
    const jobsRepository = createJobsRepository(db)
    const created = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })
    const updatedTitle = "Staff Frontend Engineer"

    expect(created.clickCount).toBe(0)
    await expect(jobsRepository.incrementClickCount(created.id)).resolves.toBe(1)
    await expect(jobsRepository.incrementClickCount(created.id)).resolves.toBe(2)
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        title: updatedTitle,
        technologies: [...TEST_JOB.technologies],
      },
    ])

    await expect(jobsRepository.findById(created.id)).resolves.toMatchObject({
      clickCount: 2,
      title: updatedTitle,
    })
    await expect(jobsRepository.incrementClickCount(MISSING_JOB_ID)).resolves.toBeNull()
  })

  describe("daily clicks", () => {
    const setUpJob = async () => {
      const db = await createTestDb()
      const company = await createCompaniesRepository(db).create(TEST_COMPANY)
      const jobsRepository = createJobsRepository(db)
      const job = await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        technologies: [...TEST_JOB.technologies],
      })
      return { db, jobsRepository, job }
    }

    it("creates the UTC daily row on the first click and increments it on the next", async () => {
      const { db, jobsRepository, job } = await setUpJob()
      const day = new Date(new Date().toISOString().slice(0, 10))

      await jobsRepository.incrementClickCount(job.id)
      await expect(db.jobDailyClick.findMany()).resolves.toEqual([
        { jobId: job.id, day, clickCount: 1 },
      ])

      await jobsRepository.incrementClickCount(job.id)
      await expect(db.jobDailyClick.findMany()).resolves.toEqual([
        { jobId: job.id, day, clickCount: 2 },
      ])
    })

    it("creates no daily row for a missing job", async () => {
      const { db, jobsRepository } = await setUpJob()

      await expect(jobsRepository.incrementClickCount(MISSING_JOB_ID)).resolves.toBeNull()
      await expect(db.jobDailyClick.count()).resolves.toBe(0)
    })

    it("rolls back the total when the daily write fails", async () => {
      const { db, jobsRepository, job } = await setUpJob()
      await db.$executeRaw`DROP TABLE job_daily_clicks`

      await expect(jobsRepository.incrementClickCount(job.id)).rejects.toThrow()
      await expect(jobsRepository.findById(job.id)).resolves.toMatchObject({
        clickCount: 0,
      })
    })

    it("removes daily rows when the job is deleted", async () => {
      const { db, jobsRepository, job } = await setUpJob()
      await jobsRepository.incrementClickCount(job.id)
      await expect(db.jobDailyClick.count()).resolves.toBe(1)

      await jobsRepository.deleteById(job.id)

      await expect(db.jobDailyClick.count()).resolves.toBe(0)
    })
  })

  it("rejects duplicate source + sourceJobId pairs", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })

    await expect(
      jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        technologies: [...TEST_JOB.technologies],
      }),
    ).rejects.toThrow()
  })

  it("reassigns a conflicting job to its new company", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const firstCompany = await companiesRepository.create(TEST_COMPANY)
    const secondCompany = await companiesRepository.create({
      ...TEST_COMPANY,
      slug: "other-company",
      name: "Other Company",
    })

    const first = await jobsRepository.create({
      ...TEST_JOB,
      companyId: firstCompany.id,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: secondCompany.id,
        title: "Updated Engineer",
        technologies: [...TEST_JOB.technologies],
      },
    ])

    await expect(jobsRepository.findById(first.id)).resolves.toMatchObject({
      companyId: secondCompany.id,
      title: "Updated Engineer",
    })
  })

  it("filters active jobs older than maxAgeMs", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)
    const now = new Date("2026-08-31T12:00:00.000Z")

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "recent",
      technologies: [...TEST_JOB.technologies],
      postedAt: new Date("2026-08-20T12:00:00.000Z"),
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "old",
      technologies: [...TEST_JOB.technologies],
      postedAt: new Date("2026-03-01T12:00:00.000Z"),
    })

    const recent = await jobsRepository.listActiveByScore({
      maxAgeMs: 1000 * 60 * 60 * 24 * 30,
      now,
    })

    expect(recent).toHaveLength(1)
    expect(recent[0]?.sourceJobId).toBe("recent")
  })

  it("deactivates only jobs missing from a successful source snapshot", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "missing-job",
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "present-job",
      technologies: [...TEST_JOB.technologies],
    })

    const deactivated = await jobsRepository.deactivateMissingBySource(TEST_JOB.source, [
      "present-job",
    ])

    expect(deactivated).toEqual([{ companyId: company.id }])
    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, "missing-job"),
    ).resolves.toMatchObject({ isActive: false })
    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, "present-job"),
    ).resolves.toMatchObject({ isActive: true })
  })

  it("retires a Himalayas copy when any other source lists the same role", async () => {
    const db = await createTestDb()
    const jobs = createJobsRepository(db)
    const company = await createCompaniesRepository(db).create(TEST_COMPANY)
    const input = {
      ...TEST_JOB,
      technologies: [...TEST_JOB.technologies],
      companyId: company.id,
    }
    const twin = await jobs.create({
      ...input,
      source: "himalayas",
      sourceJobId: "twin",
      title: "Senior React Engineer",
    })
    const otherSource = await jobs.create({
      ...input,
      source: "getonbrd",
      sourceJobId: "getonbrd-copy",
      title: "senior react engineer!",
    })
    const onlyOnHimalayas = await jobs.create({
      ...input,
      source: "himalayas",
      sourceJobId: "only",
      title: "Staff Platform Engineer",
    })
    const ambiguous = await Promise.all(
      ["first", "second"].map((sourceJobId) =>
        jobs.create({
          ...input,
          source: "himalayas",
          sourceJobId,
          title: "Mobile Engineer",
        }),
      ),
    )
    await jobs.create({
      ...input,
      source: "jobicy",
      sourceJobId: "jobicy-mobile",
      title: "Mobile Engineer",
    })

    expect(await jobs.deactivateHimalayasTwins()).toEqual([{ companyId: company.id }])
    await expect(jobs.findById(twin.id)).resolves.toMatchObject({
      isActive: false,
    })
    for (const job of [otherSource, onlyOnHimalayas, ...ambiguous]) {
      await expect(jobs.findById(job.id)).resolves.toMatchObject({
        isActive: true,
      })
    }
  })

  it("deactivates unambiguous aggregator twins only for verified ATS boards", async () => {
    const db = await createTestDb()
    const companies = createCompaniesRepository(db)
    const jobs = createJobsRepository(db)
    const company = await companies.create(TEST_COMPANY)
    await createAtsBoardsRepository(db).insertVerified("greenhouse", "acme", company.id)
    const otherCompany = await companies.create({
      ...TEST_COMPANY,
      slug: "other",
      name: "Other",
    })
    const input = { ...TEST_JOB, technologies: [...TEST_JOB.technologies] }
    const himalayas = await jobs.create({
      ...input,
      companyId: company.id,
      source: "himalayas",
      sourceJobId: "aggregator-one",
      title: "Senior React Engineer!",
    })
    const jobicy = await jobs.create({
      ...input,
      companyId: company.id,
      source: "jobicy",
      sourceJobId: "aggregator-two",
      title: "Staff React Engineer",
    })
    const other = await jobs.create({
      ...input,
      companyId: otherCompany.id,
      source: "himalayas",
      sourceJobId: "other-company",
      title: "Senior React Engineer",
    })
    const direct = await jobs.create({
      ...input,
      companyId: company.id,
      source: "greenhouse",
      sourceJobId: "direct",
      title: "senior react engineer",
    })
    const secondDirect = await jobs.create({
      ...input,
      companyId: company.id,
      source: "greenhouse",
      sourceJobId: "second-direct",
      title: "Staff React Engineer",
    })

    expect(await jobs.deactivateAggregatorTwins()).toEqual([
      { companyId: company.id },
      { companyId: company.id },
    ])
    for (const job of [himalayas, jobicy]) {
      await expect(jobs.findById(job.id)).resolves.toMatchObject({
        isActive: false,
      })
    }
    for (const job of [other, direct, secondDirect]) {
      await expect(jobs.findById(job.id)).resolves.toMatchObject({
        isActive: true,
      })
    }
  })

  it("preserves ambiguous same-title roles and matches from unverified or non-ATS sources", async () => {
    const db = await createTestDb()
    const company = await createCompaniesRepository(db).create(TEST_COMPANY)
    const jobs = createJobsRepository(db)
    await createAtsBoardsRepository(db).insertVerified("greenhouse", "acme", company.id)
    const input = {
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    }
    const ambiguous = await Promise.all(
      ["one", "two"].map((sourceJobId) =>
        jobs.create({
          ...input,
          source: "himalayas",
          sourceJobId,
          title: "Backend Engineer",
        }),
      ),
    )
    const nonAts = await jobs.create({
      ...input,
      source: "himalayas",
      sourceJobId: "aggregator-non-ats",
      title: "Frontend Engineer",
    })
    const unverified = await jobs.create({
      ...input,
      source: "jobicy",
      sourceJobId: "aggregator-unverified",
      title: "Product Designer",
    })
    await jobs.create({
      ...input,
      source: "greenhouse",
      sourceJobId: "direct",
      title: "Backend Engineer",
    })
    await jobs.create({
      ...input,
      source: "vagasremotas",
      sourceJobId: "another-board",
      title: "Frontend Engineer",
    })
    await jobs.create({
      ...input,
      source: "ashby",
      sourceJobId: "not-verified",
      title: "Product Designer",
    })

    expect(await jobs.deactivateAggregatorTwins()).toEqual([])
    for (const job of [...ambiguous, nonAts, unverified]) {
      await expect(jobs.findById(job.id)).resolves.toMatchObject({
        isActive: true,
      })
    }
  })

  it("batch retires only active requested IDs in the specified source", async () => {
    const db = await createTestDb()
    const jobsRepository = createJobsRepository(db)
    const company = await createCompaniesRepository(db).create(TEST_COMPANY)
    const jobs = await Promise.all(
      [true, true, false, true].map((isActive, index) =>
        jobsRepository.create({
          ...TEST_JOB,
          companyId: company.id,
          sourceJobId: `${TEST_JOB.sourceJobId}-${index}`,
          technologies: [...TEST_JOB.technologies],
          isActive,
        }),
      ),
    )
    const otherSource = await jobsRepository.create({
      ...TEST_JOB,
      source: `${TEST_JOB.source}-other`,
      sourceJobId: jobs[0]!.sourceJobId,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })
    const updateManyAndReturn = vi.spyOn(db.job, "updateManyAndReturn")

    await expect(jobsRepository.deactivateBySourceJobIds(TEST_JOB.source, [])).resolves.toEqual([])
    expect(updateManyAndReturn).not.toHaveBeenCalled()

    const sourceJobIds = [
      ...jobs.slice(0, 3).map((job) => job.sourceJobId),
      ...Array.from({ length: 1_000 }, (_, index) => `${TEST_JOB.sourceJobId}-missing-${index}`),
    ]
    await expect(
      jobsRepository.deactivateBySourceJobIds(TEST_JOB.source, sourceJobIds),
    ).resolves.toEqual([{ companyId: company.id }, { companyId: company.id }])
    expect(updateManyAndReturn).toHaveBeenCalledTimes(1)
    for (const job of jobs.slice(0, 2)) {
      await expect(jobsRepository.findById(job.id)).resolves.toMatchObject({
        isActive: false,
      })
    }
    for (const job of [...jobs.slice(2), otherSource]) {
      await expect(jobsRepository.findById(job.id)).resolves.toEqual(job)
    }
    await expect(
      jobsRepository.deactivateBySourceJobIds(TEST_JOB.source, sourceJobIds),
    ).resolves.toEqual([])
  })

  it("lists recent card rows for many companies without shipping descriptions", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const first = await companiesRepository.create(TEST_COMPANY)
    const second = await companiesRepository.create({
      ...TEST_COMPANY,
      slug: "globex",
      name: "Globex",
    })

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: first.id,
      sourceJobId: "recent-remote",
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: second.id,
      sourceJobId: "other-company",
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: first.id,
      sourceJobId: "too-old",
      postedAt: new Date(now.getTime() - JOB_MAX_AGE_MS - 1),
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: first.id,
      sourceJobId: "not-remote",
      remotePolicy: "hybrid",
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    const inactive = await jobsRepository.create({
      ...TEST_JOB,
      companyId: first.id,
      sourceJobId: "inactive",
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.deactivate(inactive.id)

    const cards = await jobsRepository.listCardsByCompanyIds([first.id, second.id], {
      maxAgeMs: JOB_MAX_AGE_MS,
      now,
    })

    expect(cards.map((card) => card.sourceJobId).sort()).toEqual(["other-company", "recent-remote"])
    for (const card of cards) {
      expect(card).not.toHaveProperty("description")
    }
  })

  it("filters card rows by country when requested", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "brazil-role",
      countries: ["brazil"],
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "guatemala-role",
      countries: ["guatemala"],
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })

    const cards = await jobsRepository.listCardsByCompanyIds([company.id], {
      maxAgeMs: JOB_MAX_AGE_MS,
      now,
      country: "brazil",
    })

    expect(cards.map((card) => card.sourceJobId)).toEqual(["brazil-role"])
  })

  it("splits active jobs into disjoint focus tracks and keeps signal-less jobs off React Engineering", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)
    const roleFocusByJobId = {
      "engineering-role": ["frontend", REACT_ROLE_FOCUS, SOFTWARE_ROLE_FOCUS],
      "platform-role": [PLATFORM_ROLE_FOCUS, SOFTWARE_ROLE_FOCUS],
      "ai-role": [AI_ROLE_FOCUS, SOFTWARE_ROLE_FOCUS],
      "forward-deployed-role": [FORWARD_DEPLOYED_ROLE_FOCUS, SOFTWARE_ROLE_FOCUS],
      "mobile-role": [MOBILE_ROLE_FOCUS, SOFTWARE_ROLE_FOCUS],
      "annotation-role": ["fullstack", DATA_ANNOTATION_ROLE_FOCUS],
      "product-role": [PRODUCT_ROLE_FOCUS],
      "recruiting-role": [RECRUITING_ROLE_FOCUS],
      "software-only-role": ["frontend", SOFTWARE_ROLE_FOCUS],
      "no-signal-role": [],
    }

    for (const [sourceJobId, roleFocus] of Object.entries(roleFocusByJobId)) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId,
        roleFocus,
        postedAt: now,
        technologies: [...TEST_JOB.technologies],
      })
    }

    const idsByFocus = await Promise.all(
      JOB_FOCUS_FILTER_OPTIONS.map(async ({ slug }) => {
        const jobs = await jobsRepository.listActiveByScore({
          focus: slug,
          now,
        })
        return [slug, jobs.map((job) => job.sourceJobId)]
      }),
    )

    expect(Object.fromEntries(idsByFocus)).toEqual({
      [JOB_FOCUS_ENGINEERING]: ["engineering-role"],
      [JOB_FOCUS_AI]: ["ai-role"],
      [JOB_FOCUS_FORWARD_DEPLOYED]: ["forward-deployed-role"],
      [JOB_FOCUS_CLOUD_OPS]: ["platform-role"],
      [JOB_FOCUS_MOBILE]: ["mobile-role"],
      [JOB_FOCUS_DATA_ANNOTATION]: ["annotation-role"],
      [JOB_FOCUS_PRODUCT]: ["product-role"],
      [JOB_FOCUS_RECRUITING]: ["recruiting-role"],
    })
  })

  it("filters card rows by focus track when requested", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)

    for (const [sourceJobId, roleFocus] of [
      ["engineering-role", ["frontend"]],
      ["platform-role", [PLATFORM_ROLE_FOCUS]],
    ] as const) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId,
        roleFocus: [...roleFocus],
        postedAt: now,
        technologies: [...TEST_JOB.technologies],
      })
    }

    const cards = await jobsRepository.listCardsByCompanyIds([company.id], {
      maxAgeMs: JOB_MAX_AGE_MS,
      now,
      focus: JOB_FOCUS_CLOUD_OPS,
    })

    expect(cards.map((card) => card.sourceJobId)).toEqual(["platform-role"])
  })

  it("counts regional and worldwide jobs as open to a country", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)
    const countriesByJobId = {
      "brazil-role": ["brazil"],
      "latam-role": ["latam"],
      "worldwide-role": ["worldwide"],
      "guatemala-role": ["guatemala"],
      "india-role": ["india"],
    }

    for (const [sourceJobId, countries] of Object.entries(countriesByJobId)) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId,
        countries,
        postedAt: now,
        technologies: [...TEST_JOB.technologies],
      })
    }

    const brazilJobs = await jobsRepository.listActiveByScore({
      country: "brazil",
      now,
    })
    const indiaCards = await jobsRepository.listCardsByCompanyIds([company.id], {
      maxAgeMs: JOB_MAX_AGE_MS,
      now,
      country: "india",
    })

    expect(brazilJobs.map((job) => job.sourceJobId).sort()).toEqual([
      "brazil-role",
      "latam-role",
      "worldwide-role",
    ])
    expect(indiaCards.map((card) => card.sourceJobId).sort()).toEqual([
      "india-role",
      "worldwide-role",
    ])
  })

  it("orders company card rows by most recent posted date first", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)

    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "older-high-score",
      score: 99,
      postedAt: new Date("2026-09-01T00:00:00Z"),
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "newer-low-score",
      score: 10,
      postedAt: new Date("2026-09-07T00:00:00Z"),
      technologies: [...TEST_JOB.technologies],
    })

    const cards = await jobsRepository.listCardsByCompanyIds([company.id], {
      maxAgeMs: JOB_MAX_AGE_MS,
      now,
    })

    expect(cards.map((card) => card.sourceJobId)).toEqual(["newer-low-score", "older-high-score"])
  })

  it("caps card rows per company, newest first, while counts cover every job", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const busy = await companiesRepository.create(TEST_COMPANY)
    const quiet = await companiesRepository.create({
      ...TEST_COMPANY,
      slug: "quiet-co",
      name: "Quiet Co",
    })
    const postings = [
      [busy, "busy-oldest", "2026-09-01T00:00:00Z"],
      [busy, "busy-middle", "2026-09-04T00:00:00Z"],
      [busy, "busy-newest", "2026-09-07T00:00:00Z"],
      [quiet, "quiet-only", "2026-09-02T00:00:00Z"],
    ] as const

    for (const [company, sourceJobId, postedAt] of postings) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId,
        postedAt: new Date(postedAt),
        technologies: [...TEST_JOB.technologies],
      })
    }

    const options = { maxAgeMs: JOB_MAX_AGE_MS, now }
    const cards = await jobsRepository.listCardsByCompanyIds([busy.id, quiet.id], {
      ...options,
      perCompanyLimit: 2,
    })
    const counts = await jobsRepository.countByCompanyIds([busy.id, quiet.id], options)

    expect(cards.map((card) => card.sourceJobId)).toEqual([
      "busy-newest",
      "busy-middle",
      "quiet-only",
    ])
    expect(Object.fromEntries(counts)).toEqual({
      [busy.id]: 3,
      [quiet.id]: 1,
    })
  })

  it("counts active remote jobs under the country and focus filters", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)
    const postings = [
      ["brazil-product", ["brazil"], [PRODUCT_ROLE_FOCUS], "remote", now],
      ["worldwide-product", ["worldwide"], [PRODUCT_ROLE_FOCUS], "remote", now],
      ["india-product", ["india"], [PRODUCT_ROLE_FOCUS], "remote", now],
      ["brazil-hybrid", ["brazil"], [PRODUCT_ROLE_FOCUS], "hybrid", now],
      [
        "brazil-stale",
        ["brazil"],
        [PRODUCT_ROLE_FOCUS],
        "remote",
        new Date(now.getTime() - JOB_MAX_AGE_MS - 1),
      ],
      ["brazil-platform", ["brazil"], [PLATFORM_ROLE_FOCUS], "remote", now],
    ] as const

    for (const [sourceJobId, countries, roleFocus, remotePolicy, postedAt] of postings) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId,
        countries: [...countries],
        roleFocus: [...roleFocus],
        remotePolicy,
        postedAt,
        technologies: [...TEST_JOB.technologies],
      })
    }

    const counts = await Promise.all([
      jobsRepository.countActive({ maxAgeMs: JOB_MAX_AGE_MS, now }),
      jobsRepository.countActive({
        country: "brazil",
        maxAgeMs: JOB_MAX_AGE_MS,
        now,
      }),
      jobsRepository.countActive({
        focus: JOB_FOCUS_PRODUCT,
        maxAgeMs: JOB_MAX_AGE_MS,
        now,
      }),
    ])

    expect(counts).toEqual([4, 3, 3])
  })

  it("lists active jobs of a single company by slug", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const target = await companiesRepository.create(TEST_COMPANY)
    const other = await companiesRepository.create({
      ...TEST_COMPANY,
      slug: "other-co",
      name: "Other Co",
    })

    for (const company of [target, other]) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId: company.slug,
        postedAt: now,
        technologies: [...TEST_JOB.technologies],
      })
    }

    const jobs = await jobsRepository.listActiveByScore({
      company: TEST_COMPANY.slug,
      now,
    })

    expect(jobs.map((job) => job.sourceJobId)).toEqual([TEST_COMPANY.slug])
  })

  it("searches every word across title and company name, literally and case-insensitively", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const acme = await companiesRepository.create(TEST_COMPANY)
    const other = await companiesRepository.create({
      ...TEST_COMPANY,
      name: "Umbrella",
      slug: "umbrella",
    })
    for (const [companyId, sourceJobId, title, seniority] of [
      [acme.id, "acme-react", "Staff React Engineer", "staff"],
      [acme.id, "acme-node", "Senior Node Engineer", "senior"],
      [other.id, "other-react", "Senior React Engineer", "senior"],
      [other.id, "other-literal", "100% C_Sharp \\ Engineer", "senior"],
    ] as const) {
      await jobsRepository.create({
        ...TEST_JOB,
        companyId,
        sourceJobId,
        title,
        seniority,
        technologies: [...TEST_JOB.technologies],
      })
    }
    const search = async (query: string, seniority?: string) => {
      const options = { query, seniority }
      const jobs = await jobsRepository.listActiveByScore(options)
      expect(await jobsRepository.countActive(options)).toBe(jobs.length)
      return jobs.map((job) => job.sourceJobId).sort()
    }

    expect(await search("REACT")).toEqual(["acme-react", "other-react"])
    expect(await search("robotics")).toEqual(["acme-node", "acme-react"])
    expect(await search("engineer react acme")).toEqual(["acme-react"])
    expect(await search("react", "senior")).toEqual(["other-react"])
    expect(await search("react golang")).toEqual([])
    for (const literal of ["%", "_", "\\", "100%", "c_sharp"]) {
      expect(await search(literal)).toEqual(["other-literal"])
    }
    expect(await search("' OR 1=1 --")).toEqual([])
  })

  it("deletes inactive jobs past the retention window and keeps the rest", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const now = new Date("2026-09-08T00:00:00Z")
    const company = await companiesRepository.create(TEST_COMPANY)

    const stale = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "stale",
      postedAt: new Date(now.getTime() - JOB_RETENTION_MS - 1),
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.deactivate(stale.id)

    const recentInactive = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "recent-inactive",
      postedAt: now,
      technologies: [...TEST_JOB.technologies],
    })
    await jobsRepository.deactivate(recentInactive.id)

    const active = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId: "still-active",
      postedAt: new Date(now.getTime() - JOB_RETENTION_MS - 1),
      technologies: [...TEST_JOB.technologies],
    })

    const deleted = await jobsRepository.deleteInactiveOlderThan(JOB_RETENTION_MS, now)

    expect(deleted).toBe(1)
    await expect(jobsRepository.findById(stale.id)).resolves.toBeNull()
    await expect(jobsRepository.findById(recentInactive.id)).resolves.not.toBeNull()
    await expect(jobsRepository.findById(active.id)).resolves.not.toBeNull()
  })

  it("upserts many source job ids in one statement", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)
    const postedAt = new Date("2026-09-01T00:00:00.000Z")

    const existing = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })

    const written = await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        title: "Staff Frontend Engineer",
        technologies: ["React"],
        geographies: ["latam"],
        countries: ["br"],
        score: 91,
        postedAt,
      },
      {
        ...TEST_JOB,
        companyId: company.id,
        sourceJobId: "gh-1002",
        title: "Backend Engineer",
        description: null,
        location: null,
        seniority: null,
        postedAt: null,
        technologies: [],
        geographies: [],
        countries: [],
      },
    ])

    expect(written).toBe(2)

    const updated = await jobsRepository.findById(existing.id)
    expect(updated).toMatchObject({
      title: "Staff Frontend Engineer",
      technologies: ["React"],
      geographies: ["latam"],
      countries: ["br"],
      score: 91,
      postedAt,
      isActive: true,
    })
    expect(updated?.firstSeenAt).toEqual(existing.firstSeenAt)

    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, "gh-1002"),
    ).resolves.toMatchObject({
      title: "Backend Engineer",
      description: null,
      location: null,
      seniority: null,
      postedAt: null,
      technologies: [],
      geographies: [],
      countries: [],
    })
  })

  it("keeps a stored posted_at when a later poll omits it", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)
    const postedAt = new Date("2026-08-01T00:00:00.000Z")

    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        technologies: [...TEST_JOB.technologies],
        postedAt,
      },
    ])
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        technologies: [...TEST_JOB.technologies],
        postedAt: undefined,
      },
    ])

    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, TEST_JOB.sourceJobId),
    ).resolves.toMatchObject({ postedAt })
  })

  it("refreshes last seen without rewriting content when the hash matches", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)
    const created = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
      score: 10,
    })
    await expect(
      db.job.findUnique({
        where: { id: created.id },
        select: { contentHash: true },
      }),
    ).resolves.toEqual({ contentHash: null })

    const changedAt = new Date("2026-12-01T00:00:00.000Z")
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        technologies: ["GraphQL"],
        score: 40,
        lastSeenAt: changedAt,
      },
    ])
    await expect(jobsRepository.findById(created.id)).resolves.toMatchObject({
      score: 40,
      technologies: ["GraphQL"],
      lastSeenAt: changedAt,
    })

    const seenAt = new Date("2026-12-02T00:00:00.000Z")
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        technologies: ["Rust"],
        score: 99,
        lastSeenAt: seenAt,
      },
    ])
    await expect(jobsRepository.findById(created.id)).resolves.toMatchObject({
      title: TEST_JOB.title,
      score: 40,
      technologies: ["GraphQL"],
      lastSeenAt: seenAt,
    })

    const retitledAt = new Date("2026-12-03T00:00:00.000Z")
    await jobsRepository.upsertManyBySourceJobId([
      {
        ...TEST_JOB,
        companyId: company.id,
        title: "Staff Frontend Engineer",
        technologies: [...TEST_JOB.technologies],
        score: 70,
        lastSeenAt: retitledAt,
      },
    ])
    await expect(jobsRepository.findById(created.id)).resolves.toMatchObject({
      title: "Staff Frontend Engineer",
      score: 70,
      technologies: [...TEST_JOB.technologies],
      lastSeenAt: retitledAt,
    })
  })

  it("upserts no jobs without touching the database", async () => {
    const db = await createTestDb()
    const jobsRepository = createJobsRepository(db)

    await expect(jobsRepository.upsertManyBySourceJobId([])).resolves.toBe(0)
  })

  it("upserts each chunk when the batch is larger than one statement", async () => {
    const db = await createTestDb()
    const companiesRepository = createCompaniesRepository(db)
    const jobsRepository = createJobsRepository(db)
    const company = await companiesRepository.create(TEST_COMPANY)
    const existing = await jobsRepository.create({
      ...TEST_JOB,
      companyId: company.id,
      technologies: [...TEST_JOB.technologies],
    })
    const executeRaw = vi.spyOn(db, "$executeRaw")
    const updatedTitle = "Staff Frontend Engineer"
    const inputs = Array.from({ length: JOB_UPSERT_BATCH_SIZE + 1 }, (_, index) => ({
      ...TEST_JOB,
      companyId: company.id,
      sourceJobId:
        index === JOB_UPSERT_BATCH_SIZE ? TEST_JOB.sourceJobId : `${TEST_JOB.sourceJobId}-${index}`,
      title: index === JOB_UPSERT_BATCH_SIZE ? updatedTitle : TEST_JOB.title,
      technologies: [...TEST_JOB.technologies],
    }))

    const written = await jobsRepository.upsertManyBySourceJobId(inputs)

    expect(written).toBe(JOB_UPSERT_BATCH_SIZE + 1)
    expect(executeRaw).toHaveBeenCalledTimes(2)
    const updated = await jobsRepository.findBySourceJobId(TEST_JOB.source, TEST_JOB.sourceJobId)
    expect(updated).toMatchObject({ title: updatedTitle })
    expect(updated?.firstSeenAt).toEqual(existing.firstSeenAt)
    await expect(
      jobsRepository.findBySourceJobId(TEST_JOB.source, `${TEST_JOB.sourceJobId}-0`),
    ).resolves.toMatchObject({ title: TEST_JOB.title })
  })
})
