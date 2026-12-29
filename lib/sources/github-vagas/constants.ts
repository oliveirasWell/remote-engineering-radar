export const FRONTENDBR_SOURCE_NAME = "frontendbr"

/**
 * Each name is the GitHub owner of a `<owner>/vagas` job board. The order is
 * the priority when the same post is on several of them.
 */
export const GITHUB_VAGAS_SOURCE_NAMES = [
  FRONTENDBR_SOURCE_NAME,
  "backend-br",
  "react-brasil",
] as const

export type GithubVagasSourceName = (typeof GITHUB_VAGAS_SOURCE_NAMES)[number]

export const GITHUB_VAGAS_ISSUES_PER_PAGE = 100

export const GITHUB_VAGAS_MAX_PAGES = 20

export const GITHUB_VAGAS_REQUEST_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": "remote-engineering-radar",
  "X-GitHub-Api-Version": "2022-11-28",
} as const
