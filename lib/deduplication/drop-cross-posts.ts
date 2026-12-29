import { GITHUB_VAGAS_SOURCE_NAMES } from "../sources/github-vagas/constants"
import type { NormalizedJob } from "../sources/types"
import { normalizeCompanyName, normalizeJobTitle } from "./normalize"

const VAGAS_SOURCES: ReadonlySet<string> = new Set(GITHUB_VAGAS_SOURCE_NAMES)

const postKey = (job: NormalizedJob): string =>
  `${normalizeCompanyName(job.company.name)}|${normalizeJobTitle(job.title)}`

/**
 * The same post is opened on several `vagas` boards, each with its own issue
 * URL, so the URL-based merge misses it. The first board in the list keeps it,
 * with its own link. Repeats inside one board are left as they are.
 */
export const dropCrossPosts = <Job extends NormalizedJob>(jobs: readonly Job[]): Job[] => {
  const owners = new Map<string, string>()
  return jobs.filter((job) => {
    if (!VAGAS_SOURCES.has(job.source)) {
      return true
    }
    const key = postKey(job)
    const owner = owners.get(key) ?? job.source
    owners.set(key, owner)
    return owner === job.source
  })
}
