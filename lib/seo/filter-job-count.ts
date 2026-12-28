import "server-only"
import { cacheLife } from "next/cache"
import { getDb } from "@/lib/db/client"
import { createJobsRepository } from "@/lib/db/repositories/jobs-repository"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { REPORT_CACHE_LIFE } from "@/lib/report/constants"
import type { IndexableFilter } from "./indexable-filter/indexable-filter"

/** Jobs the site lists under one single-filter hub. */
export const filterJobCount = async (filter: IndexableFilter): Promise<number> => {
  "use cache"
  cacheLife(REPORT_CACHE_LIFE)
  return createJobsRepository(getDb()).countActive({
    ...filter,
    maxAgeMs: JOB_MAX_AGE_MS,
  })
}
