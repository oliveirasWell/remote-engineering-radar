import {
  createGithubIssuesAdapter,
  type GithubIssuesAdapterOptions,
} from "../github-issues/github-issues-adapter"
import type { JobSource } from "../types"
import type { GithubVagasSourceName } from "./constants"
import { normalizeGithubVagasIssue } from "./normalize-github-vagas-issue"

export const createGithubVagasAdapter = ({
  source,
  ...options
}: GithubIssuesAdapterOptions & { source: GithubVagasSourceName }): JobSource =>
  createGithubIssuesAdapter({
    ...options,
    name: source,
    repository: `${source}/vagas`,
    normalize: (issue) => normalizeGithubVagasIssue(issue, source),
  })
