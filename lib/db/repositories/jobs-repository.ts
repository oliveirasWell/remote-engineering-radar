import { Prisma, type Job as PrismaJob } from "@prisma/client"
import { LISTED_ROLE_FOCUS_VALUES } from "@/lib/classification/lanes/lane-strategies"
import type { JobGeography } from "@/lib/classification/types"
import {
  JOB_MAX_AGE_MS,
  REMOTE_POLICY_REMOTE,
  type JobCountrySlug,
  type JobFocusSlug,
  type JobSort,
} from "@/lib/jobs/constants"
import { contentHash } from "@/lib/jobs/content-hash"
import type { Job, JobCard, NewJob } from "@/lib/jobs/types"
import { SITEMAP_MAX_JOBS } from "@/lib/seo/constants"
import type { Db } from "../client"
import { runInTransaction } from "../run-in-transaction"
import { countryFilter } from "./country-filter"
import { focusFilter } from "./focus-filter"
import { coalescedPostedAtFilter } from "./posted-at-filter"
import { JOB_ORDER_BY, JOB_UPSERT_BATCH_SIZE } from "./constants"

const HIMALAYAS_SOURCE = "himalayas"
export const AGGREGATOR_SOURCES = [HIMALAYAS_SOURCE, "jobicy"] as const
const DIRECT_BOARD_SOURCES = ["greenhouse", "ashby", "lever"] as const

const IS_LISTED: Prisma.JobWhereInput = {
  OR: LISTED_ROLE_FOCUS_VALUES.map((focus) => ({ roleFocus: { array_contains: [focus] } })),
}

const toStringArray = (column: string, value: Prisma.JsonValue): string[] => {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Invalid jobs.${column} JSON: expected an array of strings`)
  }

  return [...value]
}

const toGeographies = (value: Prisma.JsonValue): JobGeography[] =>
  toStringArray("geographies", value).filter(
    (entry): entry is JobGeography =>
      entry === "brazil" || entry === "latam" || entry === "americas" || entry === "worldwide",
  )

/** Every column a list view renders — notably not `description`. */
const jobCardColumns = {
  id: true,
  companyId: true,
  source: true,
  sourceJobId: true,
  title: true,
  url: true,
  location: true,
  remotePolicy: true,
  technologies: true,
  geographies: true,
  countries: true,
  roleFocus: true,
  seniority: true,
  score: true,
  postedAt: true,
  firstSeenAt: true,
  isActive: true,
  clickCount: true,
} as const

type JobCardRow = Prisma.JobGetPayload<{ select: typeof jobCardColumns }>

const toJobCard = (row: JobCardRow): JobCard => ({
  ...row,
  technologies: toStringArray("technologies", row.technologies),
  geographies: toGeographies(row.geographies),
  countries: toStringArray("countries", row.countries),
  roleFocus: toStringArray("roleFocus", row.roleFocus),
})

const toJob = (row: PrismaJob): Job => ({
  ...toJobCard(row),
  description: row.description,
  lastSeenAt: row.lastSeenAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

type CompanyJobsOptions = {
  maxAgeMs?: number
  now?: Date
  activeOnly?: boolean
  country?: JobCountrySlug
  focus?: JobFocusSlug
}

const companyJobsWhere = (
  companyIds: string[],
  options?: CompanyJobsOptions,
): Prisma.JobWhereInput => {
  const freshness = (): Prisma.JobWhereInput => {
    if (options?.maxAgeMs !== undefined) {
      const now = options.now ?? new Date()
      return {
        isActive: true,
        remotePolicy: REMOTE_POLICY_REMOTE,
        ...coalescedPostedAtFilter("gte", new Date(now.getTime() - options.maxAgeMs)),
      }
    }
    return options?.activeOnly ? { isActive: true } : {}
  }

  return {
    companyId: { in: companyIds },
    AND: [freshness(), countryFilter(options?.country), focusFilter(options?.focus)],
  }
}

type RankedJob = {
  id: string
  companyId: string
  postedAt: Date | null
  firstSeenAt: Date
  score: number
}

/** Most recently posted first, then the higher score. */
const newestFirst = (left: RankedJob, right: RankedJob): number => {
  const leftMs = (left.postedAt ?? left.firstSeenAt).getTime()
  const rightMs = (right.postedAt ?? right.firstSeenAt).getTime()
  return rightMs === leftMs ? right.score - left.score : rightMs - leftMs
}

const keepPerCompany = (sorted: RankedJob[], limit: number): string[] => {
  const kept = new Map<string, number>()
  return sorted
    .filter((job) => {
      const count = kept.get(job.companyId) ?? 0
      kept.set(job.companyId, count + 1)
      return count < limit
    })
    .map((job) => job.id)
}

/** Case-insensitive substring match; LIKE wildcards in the value stay literal. */
const containsText = (value: string) => ({
  contains: value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_"),
  mode: "insensitive" as const,
})

type ActiveJobsOptions = {
  minimumScore?: number
  technology?: string
  seniority?: string
  remotePolicy?: string
  country?: JobCountrySlug
  focus?: JobFocusSlug
  company?: string
  location?: string
  query?: string
  maxAgeMs?: number
  now?: Date
}

/** Every word must appear in the job title or the company name. */
const searchFilters = ({ query = "" }: ActiveJobsOptions = {}): Prisma.JobWhereInput[] =>
  (query.match(/\S+/g) ?? []).map((word) => {
    const match = containsText(word)
    return { OR: [{ title: match }, { company: { name: match } }] }
  })

/** The jobs the site lists; one definition for the list and its count. */
const activeJobsWhere = (options?: ActiveJobsOptions): Prisma.JobWhereInput => {
  const now = options?.now ?? new Date()
  return {
    isActive: true,
    remotePolicy: options?.remotePolicy ?? REMOTE_POLICY_REMOTE,
    ...(options?.minimumScore === undefined ? {} : { score: { gte: options.minimumScore } }),
    ...(options?.seniority ? { seniority: options.seniority } : {}),
    ...(options?.company ? { company: { slug: options.company } } : {}),
    ...(options?.location ? { location: containsText(options.location) } : {}),
    ...(options?.technology ? { technologies: { array_contains: [options.technology] } } : {}),
    AND: [
      countryFilter(options?.country),
      focusFilter(options?.focus),
      ...searchFilters(options),
      options?.maxAgeMs === undefined
        ? {}
        : coalescedPostedAtFilter("gte", new Date(now.getTime() - options.maxAgeMs)),
    ],
  }
}

const facetColumns = { companyId: true, technologies: true, countries: true } as const

type JobFacets = Pick<JobCard, "companyId" | "technologies" | "countries">

const toJobFacets = (row: Prisma.JobGetPayload<{ select: typeof facetColumns }>): JobFacets => ({
  companyId: row.companyId,
  technologies: toStringArray("technologies", row.technologies),
  countries: toStringArray("countries", row.countries),
})

const createData = (input: NewJob, now: Date): Prisma.JobUncheckedCreateInput => ({
  companyId: input.companyId,
  source: input.source,
  sourceJobId: input.sourceJobId,
  title: input.title,
  url: input.url,
  location: input.location ?? null,
  remotePolicy: input.remotePolicy ?? null,
  description: input.description ?? null,
  technologies: input.technologies ?? [],
  geographies: input.geographies ?? [],
  countries: input.countries ?? [],
  roleFocus: input.roleFocus ?? [],
  seniority: input.seniority ?? null,
  score: input.score ?? 0,
  postedAt: input.postedAt ?? null,
  firstSeenAt: input.firstSeenAt ?? now,
  lastSeenAt: input.lastSeenAt ?? now,
  isActive: input.isActive ?? true,
})

export const chunkRows = <T>(rows: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, index) =>
    rows.slice(index * size, index * size + size),
  )

const upsertJobBatch = (db: Db, rows: readonly NewJob[], now: Date): Promise<number> => {
  const column = <T>(select: (input: NewJob) => T): T[] => rows.map(select)

  return db.$executeRaw(Prisma.sql`
    INSERT INTO jobs (
      company_id, source, source_job_id, title, url, location, remote_policy,
      description, technologies, geographies, countries, role_focus, seniority,
      score, posted_at, first_seen_at, last_seen_at, is_active, content_hash
    )
    SELECT
      company_id, source, source_job_id, title, url, location, remote_policy,
      description, technologies::jsonb, geographies::jsonb, countries::jsonb,
      role_focus::jsonb, seniority, score, posted_at, first_seen_at,
      last_seen_at, is_active, content_hash
    FROM unnest(
      ${column((row) => row.companyId)}::uuid[],
      ${column((row) => row.source)}::text[],
      ${column((row) => row.sourceJobId)}::text[],
      ${column((row) => row.title)}::text[],
      ${column((row) => row.url)}::text[],
      ${column((row) => row.location ?? null)}::text[],
      ${column((row) => row.remotePolicy ?? null)}::text[],
      ${column((row) => row.description ?? null)}::text[],
      ${column((row) => JSON.stringify(row.technologies ?? []))}::text[],
      ${column((row) => JSON.stringify(row.geographies ?? []))}::text[],
      ${column((row) => JSON.stringify(row.countries ?? []))}::text[],
      ${column((row) => JSON.stringify(row.roleFocus ?? []))}::text[],
      ${column((row) => row.seniority ?? null)}::text[],
      ${column((row) => row.score ?? 0)}::int[],
      ${column((row) => row.postedAt ?? null)}::timestamptz[],
      ${column((row) => row.firstSeenAt ?? now)}::timestamptz[],
      ${column((row) => row.lastSeenAt ?? now)}::timestamptz[],
      ${column((row) => row.isActive ?? true)}::boolean[],
      ${column((row) =>
        contentHash({
          title: row.title,
          url: row.url,
          location: row.location,
          description: row.description,
          remotePolicy: row.remotePolicy,
          countries: row.countries,
        }),
      )}::text[]
    ) AS t(
      company_id, source, source_job_id, title, url, location, remote_policy,
      description, technologies, geographies, countries, role_focus, seniority,
      score, posted_at, first_seen_at, last_seen_at, is_active, content_hash
    )
    ON CONFLICT (source, source_job_id) DO UPDATE SET
      company_id = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.company_id ELSE jobs.company_id END,
      title = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.title ELSE jobs.title END,
      url = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.url ELSE jobs.url END,
      location = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.location ELSE jobs.location END,
      remote_policy = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.remote_policy ELSE jobs.remote_policy END,
      description = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.description ELSE jobs.description END,
      technologies = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.technologies ELSE jobs.technologies END,
      geographies = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.geographies ELSE jobs.geographies END,
      countries = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.countries ELSE jobs.countries END,
      role_focus = EXCLUDED.role_focus,
      seniority = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.seniority ELSE jobs.seniority END,
      score = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN EXCLUDED.score ELSE jobs.score END,
      posted_at = CASE WHEN jobs.content_hash IS DISTINCT FROM EXCLUDED.content_hash THEN COALESCE(EXCLUDED.posted_at, jobs.posted_at) ELSE jobs.posted_at END,
      content_hash = EXCLUDED.content_hash,
      last_seen_at = EXCLUDED.last_seen_at,
      is_active = EXCLUDED.is_active,
      updated_at = ${now}
  `)
}

const writeJobBatches = async (
  db: Db,
  batches: readonly (readonly NewJob[])[],
  now: Date,
): Promise<number> => {
  const [batch, ...rest] = batches
  return batch === undefined
    ? 0
    : (await upsertJobBatch(db, batch, now)) + (await writeJobBatches(db, rest, now))
}

export const createJobsRepository = (db: Db) => ({
  create: async (input: NewJob): Promise<Job> =>
    toJob(await db.job.create({ data: createData(input, new Date()) })),

  findById: async (id: string): Promise<Job | null> => {
    const row = await db.job.findUnique({ where: { id } })
    return row ? toJob(row) : null
  },

  listSitemapJobs: async (now: Date = new Date()): Promise<{ id: string }[]> =>
    db.job.findMany({
      where: {
        isActive: true,
        remotePolicy: REMOTE_POLICY_REMOTE,
        AND: [coalescedPostedAtFilter("gte", new Date(now.getTime() - JOB_MAX_AGE_MS)), IS_LISTED],
      },
      select: { id: true },
      orderBy: JOB_ORDER_BY.newest,
      take: SITEMAP_MAX_JOBS,
    }),

  findBySourceJobId: async (source: string, sourceJobId: string): Promise<Job | null> => {
    const row = await db.job.findUnique({
      where: { source_sourceJobId: { source, sourceJobId } },
    })
    return row ? toJob(row) : null
  },

  listByCompanyId: async (companyId: string): Promise<Job[]> =>
    (await db.job.findMany({ where: { companyId } })).map(toJob),

  listCardsByCompanyIds: async (
    companyIds: string[],
    options?: CompanyJobsOptions & { perCompanyLimit?: number },
  ): Promise<JobCard[]> => {
    if (companyIds.length === 0) {
      return []
    }

    const where = companyJobsWhere(companyIds, options)
    const perCompanyLimit = options?.perCompanyLimit
    // Prisma cannot take N rows per group, so rank on a few narrow columns
    // first and load full cards only for the rows that are kept.
    const keptIds =
      perCompanyLimit === undefined
        ? undefined
        : keepPerCompany(
            (
              await db.job.findMany({
                where,
                select: {
                  id: true,
                  companyId: true,
                  postedAt: true,
                  firstSeenAt: true,
                  score: true,
                },
              })
            ).sort(newestFirst),
            perCompanyLimit,
          )

    const rows = await db.job.findMany({
      where: keptIds ? { id: { in: keptIds } } : where,
      select: jobCardColumns,
    })

    return rows.map(toJobCard).sort(newestFirst)
  },

  /** Only the columns the company directory aggregates. */
  listFacetsByCompanyIds: async (
    companyIds: string[],
    options?: CompanyJobsOptions,
  ): Promise<JobFacets[]> => {
    if (companyIds.length === 0) {
      return []
    }

    const rows = await db.job.findMany({
      where: companyJobsWhere(companyIds, options),
      select: facetColumns,
    })
    return rows.map(toJobFacets)
  },

  /** The facet columns of every job `countActive` counts. */
  listActiveFacets: async (options?: ActiveJobsOptions): Promise<JobFacets[]> =>
    (await db.job.findMany({ where: activeJobsWhere(options), select: facetColumns })).map(
      toJobFacets,
    ),

  /** Every stored remote job dated since the cutoff, closed ones included. */
  listRemoteSince: async (cutoff: Date) =>
    (
      await db.job.findMany({
        where: {
          remotePolicy: REMOTE_POLICY_REMOTE,
          ...coalescedPostedAtFilter("gte", cutoff),
        },
        select: {
          ...facetColumns,
          title: true,
          source: true,
          isActive: true,
          roleFocus: true,
          seniority: true,
          postedAt: true,
          firstSeenAt: true,
        },
      })
    ).map((row) => ({
      ...row,
      ...toJobFacets(row),
      roleFocus: toStringArray("role_focus", row.roleFocus),
    })),

  countByCompanyIds: async (
    companyIds: string[],
    options?: CompanyJobsOptions,
  ): Promise<Map<string, number>> => {
    if (companyIds.length === 0) {
      return new Map()
    }

    const groups = await db.job.groupBy({
      by: ["companyId"],
      where: companyJobsWhere(companyIds, options),
      _count: { _all: true },
    })
    return new Map(groups.map((group) => [group.companyId, group._count._all]))
  },

  listActiveByScore: async (
    options?: ActiveJobsOptions & {
      limit?: number
      offset?: number
      sort?: JobSort
    },
  ): Promise<JobCard[]> => {
    const rows = await db.job.findMany({
      where: activeJobsWhere(options),
      select: jobCardColumns,
      orderBy: JOB_ORDER_BY[options?.sort ?? "relevance"],
      take: options?.limit,
      skip: options?.offset,
    })
    return rows.map(toJobCard)
  },

  countActive: async (options?: ActiveJobsOptions): Promise<number> =>
    db.job.count({ where: activeJobsWhere(options) }),

  incrementClickCount: (id: string): Promise<number | null> =>
    runInTransaction(db, async (tx) => {
      const [row] = await tx.job.updateManyAndReturn({
        where: { id },
        data: { clickCount: { increment: 1 } },
        select: { clickCount: true },
      })
      if (!row) {
        return null
      }

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO job_daily_clicks (job_id, day, click_count)
        VALUES (${id}::uuid, (now() AT TIME ZONE 'UTC')::date, 1)
        ON CONFLICT (job_id, day)
        DO UPDATE SET click_count = job_daily_clicks.click_count + 1
      `)
      return row.clickCount
    }),

  updateScore: async (id: string, score: number): Promise<Job | null> => {
    const [row] = await db.job.updateManyAndReturn({
      where: { id },
      data: { score, updatedAt: new Date() },
    })
    return row ? toJob(row) : null
  },

  /**
   * One statement per chunk, so a full day's descriptions stay under the
   * client query timeout. A conflict keeps the stored `firstSeenAt`, and
   * keeps the stored `postedAt` when the batch has none: feeds routinely
   * drop that date, and wiping it both stops the job ageing out and sorts
   * it NULLS FIRST. `score` is always written.
   */
  upsertManyBySourceJobId: async (inputs: NewJob[]): Promise<number> => {
    // ON CONFLICT DO UPDATE errors when one statement hits a key twice.
    const rows = [
      ...new Map(
        inputs.map((input) => [`${input.source}\u0000${input.sourceJobId}`, input]),
      ).values(),
    ]
    return rows.length === 0
      ? 0
      : writeJobBatches(db, chunkRows(rows, JOB_UPSERT_BATCH_SIZE), new Date())
  },

  /** Stored canonical hashes. A missing id is new; a null hash counts as changed. */
  findStoredContentHashes: async (
    source: string,
    sourceJobIds: readonly string[],
  ): Promise<Map<string, string | null>> =>
    sourceJobIds.length === 0
      ? new Map()
      : new Map(
          (
            await db.job.findMany({
              where: { source, sourceJobId: { in: [...sourceJobIds] } },
              select: { sourceJobId: true, contentHash: true },
            })
          ).map((row) => [row.sourceJobId, row.contentHash]),
        ),

  deactivateMissingBySource: async (
    source: string,
    sourceJobIds: string[],
  ): Promise<{ companyId: string }[]> =>
    db.job.updateManyAndReturn({
      where: {
        source,
        isActive: true,
        ...(sourceJobIds.length === 0 ? {} : { sourceJobId: { notIn: sourceJobIds } }),
      },
      data: { isActive: false, updatedAt: new Date() },
      select: { companyId: true },
    }),

  deactivateBySourceJobIds: async (
    source: string,
    sourceJobIds: string[],
  ): Promise<{ companyId: string }[]> => {
    if (sourceJobIds.length === 0) {
      return []
    }
    return db.job.updateManyAndReturn({
      where: { source, sourceJobId: { in: sourceJobIds }, isActive: true },
      data: { isActive: false, updatedAt: new Date() },
      select: { companyId: true },
    })
  },

  deactivateOlderThan: async (
    maxAgeMs: number,
    now: Date = new Date(),
  ): Promise<{ companyId: string }[]> =>
    db.job.updateManyAndReturn({
      where: {
        isActive: true,
        ...coalescedPostedAtFilter("lt", new Date(now.getTime() - maxAgeMs)),
      },
      data: { isActive: false, updatedAt: now },
      select: { companyId: true },
    }),

  /**
   * One opening is one company, title, and posting day. The first copy stored
   * stays, takes the others' countries, and the rest are deleted. This covers
   * copies that reach the database in different runs. A dry run only reads.
   * Returns one row per copy.
   */
  mergeHimalayasCountryCopies: async ({ dryRun = false } = {}): Promise<
    { companyId: string; sourceJobId: string }[]
  > => {
    const copies = Prisma.sql`
      copies AS (
        SELECT id, location, countries, geographies,
          first_value(id) OVER (
            PARTITION BY company_id,
              btrim(regexp_replace(lower(title), '[^a-z0-9+#.]+', ' ', 'g')),
              (posted_at AT TIME ZONE 'UTC')::date
            ORDER BY is_active DESC, first_seen_at, posted_at, source_job_id COLLATE "C"
          ) AS kept_id
        FROM jobs
        WHERE source = ${HIMALAYAS_SOURCE} AND posted_at IS NOT NULL
          AND btrim(regexp_replace(lower(title), '[^a-z0-9+#.]+', ' ', 'g')) <> ''
      )`
    const extraCopy = Prisma.sql`jobs.id = copies.id AND copies.id <> copies.kept_id`
    const returned = Prisma.sql`jobs.company_id AS "companyId", jobs.source_job_id AS "sourceJobId"`
    if (dryRun) {
      return db.$queryRaw(Prisma.sql`
        WITH ${copies}
        SELECT ${returned} FROM jobs JOIN copies ON ${extraCopy}
      `)
    }

    return db.$queryRaw(Prisma.sql`
      WITH ${copies},
      merged AS (
        SELECT kept_id,
          string_agg(DISTINCT part, ', ' ORDER BY part) AS location,
          jsonb_agg(DISTINCT country) FILTER (WHERE country IS NOT NULL) AS countries,
          jsonb_agg(DISTINCT geography) FILTER (WHERE geography IS NOT NULL) AS geographies
        FROM copies
        LEFT JOIN LATERAL unnest(string_to_array(copies.location, ', ')) part ON true
        LEFT JOIN LATERAL jsonb_array_elements(copies.countries) country ON true
        LEFT JOIN LATERAL jsonb_array_elements(copies.geographies) geography ON true
        GROUP BY kept_id
        HAVING count(DISTINCT id) > 1
      ),
      kept AS (
        UPDATE jobs SET
          location = merged.location,
          countries = coalesce(merged.countries, '[]'),
          geographies = coalesce(merged.geographies, '[]'),
          updated_at = ${new Date()}
        FROM merged
        WHERE jobs.id = merged.kept_id
      )
      DELETE FROM jobs USING copies
      WHERE ${extraCopy}
      RETURNING ${returned}
    `)
  },

  deactivateAggregatorTwins: async (): Promise<{ companyId: string }[]> =>
    db.$queryRaw<{ companyId: string }[]>(Prisma.sql`
      UPDATE jobs aggregator
      SET is_active = false, updated_at = ${new Date()}
      WHERE aggregator.is_active
        AND aggregator.source IN (${Prisma.join(AGGREGATOR_SOURCES)})
        AND btrim(regexp_replace(lower(aggregator.title), '[^a-z0-9+#.]+', ' ', 'g')) <> ''
        -- ponytail: keep ambiguous same-title groups until sources share a
        -- requisition ID; a title alone cannot distinguish their openings.
        AND (
          SELECT count(*) FROM jobs peer
          WHERE peer.company_id = aggregator.company_id AND peer.is_active
            AND peer.source IN (${Prisma.join(AGGREGATOR_SOURCES)})
            AND btrim(regexp_replace(lower(peer.title), '[^a-z0-9+#.]+', ' ', 'g')) =
              btrim(regexp_replace(lower(aggregator.title), '[^a-z0-9+#.]+', ' ', 'g'))
        ) = 1
        AND (
          SELECT count(*) FROM jobs direct
          WHERE direct.company_id = aggregator.company_id AND direct.is_active
            AND direct.source IN (${Prisma.join(DIRECT_BOARD_SOURCES)})
            AND btrim(regexp_replace(lower(direct.title), '[^a-z0-9+#.]+', ' ', 'g')) =
              btrim(regexp_replace(lower(aggregator.title), '[^a-z0-9+#.]+', ' ', 'g'))
            AND EXISTS (
              SELECT 1 FROM ats_boards board
              WHERE board.company_id = direct.company_id AND board.ats = direct.source
            )
        ) = 1
      RETURNING aggregator.company_id AS "companyId"
    `),

  /**
   * Himalayas is the source of last resort: a copy any other source also
   * lists (same company, same normalized title) adds nothing, so it retires.
   * Like `deactivateAggregatorTwins`, an ambiguous title Himalayas lists more
   * than once stays, because a title alone cannot tell its openings apart.
   */
  deactivateHimalayasTwins: async (): Promise<{ companyId: string }[]> =>
    db.$queryRaw<{ companyId: string }[]>(Prisma.sql`
      UPDATE jobs himalayas
      SET is_active = false, updated_at = ${new Date()}
      WHERE himalayas.is_active
        AND himalayas.source = ${HIMALAYAS_SOURCE}
        AND btrim(regexp_replace(lower(himalayas.title), '[^a-z0-9+#.]+', ' ', 'g')) <> ''
        AND (
          SELECT count(*) FROM jobs peer
          WHERE peer.company_id = himalayas.company_id AND peer.is_active
            AND peer.source = ${HIMALAYAS_SOURCE}
            AND btrim(regexp_replace(lower(peer.title), '[^a-z0-9+#.]+', ' ', 'g')) =
              btrim(regexp_replace(lower(himalayas.title), '[^a-z0-9+#.]+', ' ', 'g'))
        ) = 1
        AND EXISTS (
          SELECT 1 FROM jobs other
          WHERE other.company_id = himalayas.company_id AND other.is_active
            AND other.source <> ${HIMALAYAS_SOURCE}
            AND btrim(regexp_replace(lower(other.title), '[^a-z0-9+#.]+', ' ', 'g')) =
              btrim(regexp_replace(lower(himalayas.title), '[^a-z0-9+#.]+', ' ', 'g'))
        )
      RETURNING himalayas.company_id AS "companyId"
    `),

  /** Rows are only ever deactivated, so without this the table grows forever. */
  deleteInactiveOlderThan: async (retentionMs: number, now: Date = new Date()): Promise<number> =>
    (
      await db.job.deleteMany({
        where: {
          isActive: false,
          ...coalescedPostedAtFilter("lt", new Date(now.getTime() - retentionMs)),
        },
      })
    ).count,

  deactivate: async (id: string): Promise<Job | null> => {
    const [row] = await db.job.updateManyAndReturn({
      where: { id },
      data: { isActive: false, updatedAt: new Date() },
    })
    return row ? toJob(row) : null
  },

  deleteById: async (id: string): Promise<boolean> =>
    (await db.job.deleteMany({ where: { id } })).count > 0,
})
