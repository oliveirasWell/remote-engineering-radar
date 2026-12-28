import type { Prisma } from "@prisma/client"
import type { WeeklyReport } from "@/lib/report/types"
import type { Db } from "../client"

type Breakdowns = Pick<
  WeeklyReport,
  "companies" | "technologies" | "countries" | "focus" | "seniority"
>

export const createWeeklySnapshotsRepository = (db: Db) => ({
  upsert: async ({
    week,
    start,
    total,
    companyCount,
    inProgress: _inProgress,
    ...breakdowns
  }: WeeklyReport): Promise<void> => {
    const data = { start, total, companyCount, breakdowns: breakdowns as Prisma.InputJsonObject }
    await db.weeklyMarketSnapshot.upsert({
      where: { week },
      create: { week, ...data },
      update: data,
    })
  },

  /** Newest week first. A stored week reads as finished. */
  list: async (): Promise<WeeklyReport[]> =>
    (await db.weeklyMarketSnapshot.findMany({ orderBy: { week: "desc" } })).map(
      ({ week, start, total, companyCount, breakdowns }) => ({
        week,
        start,
        total,
        companyCount,
        inProgress: false,
        ...(breakdowns as unknown as Breakdowns),
      }),
    ),
})
