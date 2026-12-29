import {
  createGithubIssuesAdapter,
  type GithubIssuesAdapterOptions,
} from "../github-issues/github-issues-adapter"
import type { JobSource } from "../types"
import { QUAVE_REPOSITORY, QUAVE_SOURCE_NAME } from "./constants"
import { normalizeQuaveIssue } from "./normalize-quave-issue"

export const createQuaveAdapter = (options: GithubIssuesAdapterOptions = {}): JobSource =>
  createGithubIssuesAdapter({
    ...options,
    name: QUAVE_SOURCE_NAME,
    repository: QUAVE_REPOSITORY,
    normalize: normalizeQuaveIssue,
  })
