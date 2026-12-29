export const FRONTENDBR_SOURCE_NAME = "frontendbr"

export const GITHUB_VAGAS_SOURCE_NAMES = [
  FRONTENDBR_SOURCE_NAME,
  "backend-br",
  "react-brasil",
] as const

export type GithubVagasSourceName = (typeof GITHUB_VAGAS_SOURCE_NAMES)[number]
