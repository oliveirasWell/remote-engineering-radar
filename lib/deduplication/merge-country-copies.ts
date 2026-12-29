import { HIMALAYAS_SOURCE_NAME } from "../sources/himalayas/constants"
import type { NormalizedJob } from "../sources/types"
import { normalizeCompanyName, normalizeJobTitle } from "./normalize"

type LocatedJob = NormalizedJob & { countries: string[]; geographies: string[] }

const openingKey = (job: LocatedJob): string => {
  const title = normalizeJobTitle(job.title)
  return job.source === HIMALAYAS_SOURCE_NAME && job.postedAt && title
    ? `${normalizeCompanyName(job.company.name)}|${title}|${job.postedAt.toISOString().slice(0, 10)}`
    : `${job.source}::${job.sourceJobId}`
}

const union = (values: string[]): string[] => [...new Set(values)].sort()

const earliestFirst = (left: LocatedJob, right: LocatedJob): number =>
  (left.postedAt?.getTime() ?? 0) - (right.postedAt?.getTime() ?? 0) ||
  (left.sourceJobId < right.sourceJobId ? -1 : 1)

export const mergeCountryCopies = <T extends LocatedJob>(jobs: readonly T[]): T[] =>
  [...Map.groupBy(jobs, openingKey).values()].map((copies) => {
    const kept = copies.toSorted(earliestFirst)[0]!
    return copies.length === 1
      ? kept
      : {
          ...kept,
          location: union(copies.flatMap((job) => job.location?.split(", ") ?? [])).join(", "),
          countries: union(copies.flatMap((job) => job.countries)),
          geographies: union(copies.flatMap((job) => job.geographies)),
        }
  })
