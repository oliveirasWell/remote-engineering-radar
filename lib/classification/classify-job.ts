import { HACKER_NEWS_SOURCE_NAME } from "@/lib/sources/hackernews/constants"
import { foldText } from "@/lib/text/fold-text/fold-text"
import {
  RELEVANT_TECHNOLOGY_NAMES,
  SOFTWARE_ROLE_FOCUS,
  TECHNOLOGY_PATTERNS,
  UNRELATED_STACK_PATTERNS,
} from "./constants"
import {
  LANE_ROLE_FOCUS_VALUES,
  LISTED_ROLE_FOCUS_VALUES,
  laneRoleFocus,
} from "./lanes/lane-strategies"
import { QA_POSITIONS } from "./lanes/constants"
import type { JobClassification, JobRemotePolicy } from "./types"
import { VOCABULARY } from "./vocabulary/vocabulary"

export type ClassifyJobInput = {
  title: string
  description?: string
  location?: string
  remotePolicy?: string
  technologies?: string[]
  source?: string
}

const buildHaystack = (input: ClassifyJobInput): string =>
  [input.title, input.description, input.location, input.remotePolicy].filter(Boolean).join("\n")

const matchesAny = (patterns: readonly RegExp[], text: string): boolean =>
  patterns.some((pattern) => pattern.test(text))

/** First hit wins, most junior first, so "Senior Intern" stays junior. */
const SENIORITY_ORDER = ["junior", "mid", "principal", "staff", "senior"] as const

const classifySeniority = (title: string, haystack: string): JobClassification["seniority"] =>
  SENIORITY_ORDER.find(
    (level) =>
      matchesAny(VOCABULARY.seniority[level], haystack) ||
      matchesAny(VOCABULARY.seniorityTitle[level], title),
  )

/** Title and location name the work model; the most permissive wins. */
const TITLE_POLICY_ORDER = ["remote", "hybrid", "onsite"] as const

/** A body mentioning remote work in passing must not outvote its stated model. */
const BODY_POLICY_ORDER = ["hybrid", "onsite", "remote"] as const

const firstPolicy = (
  order: readonly JobRemotePolicy[],
  patterns: Record<JobRemotePolicy, readonly RegExp[]>,
  text: string,
): JobRemotePolicy | undefined => order.find((policy) => matchesAny(patterns[policy], text))

const stripBenefitNoise = (text: string): string =>
  VOCABULARY.remote.benefitNoise.reduce(
    (remaining, pattern) => remaining.replace(new RegExp(pattern.source, `${pattern.flags}g`), " "),
    text,
  )

const classifyRemotePolicy = (input: ClassifyJobInput): JobClassification["remotePolicy"] => {
  const explicit = input.remotePolicy?.toLowerCase()
  return explicit === "remote" || explicit === "hybrid" || explicit === "onsite"
    ? explicit
    : (firstPolicy(
        TITLE_POLICY_ORDER,
        VOCABULARY.remote.title,
        foldText([input.title, input.location, input.remotePolicy].filter(Boolean).join("\n")),
      ) ??
        firstPolicy(
          BODY_POLICY_ORDER,
          VOCABULARY.remote.body,
          stripBenefitNoise(foldText(input.description ?? "")),
        ))
}

const GEOGRAPHY_ORDER = ["brazil", "latam", "americas", "worldwide"] as const

const classifyGeography = (haystack: string): JobClassification["geography"] =>
  GEOGRAPHY_ORDER.filter((region) => matchesAny(VOCABULARY.geography[region], haystack))

/**
 * Scored disciplines, not chips. `mobile` is absent on purpose: it is a lane
 * value now, and a body that says "mobile" must not claim the Mobile chip.
 */
const DISCIPLINE_ORDER = ["frontend", "fullstack", "backend"] as const

const classifyRoleFocus = (
  title: string,
  haystack: string,
  technologies: string[],
  source: string | undefined,
): JobClassification["roleFocus"] => {
  const lane = laneRoleFocus({ title, haystack })
  const disciplines = DISCIPLINE_ORDER.filter((focus) =>
    matchesAny(VOCABULARY.roleFocus[focus], haystack),
  )
  // Title only: a description that mentions tech does not make a tech job. Hacker News
  // is the exception, because its header often names no role at all.
  const isSoftware =
    matchesAny([...VOCABULARY.softwareTitle, ...QA_POSITIONS], title) ||
    (source === HACKER_NEWS_SOURCE_NAME &&
      (disciplines.length > 0 || technologies.some((tech) => RELEVANT_TECHNOLOGY_NAMES.has(tech))))

  return [...(lane ? [lane] : []), ...disciplines, ...(isSoftware ? [SOFTWARE_ROLE_FOCUS] : [])]
}

const extractTechnologies = (input: ClassifyJobInput, haystack: string): string[] => [
  ...new Set([
    ...(input.technologies ?? []),
    ...TECHNOLOGY_PATTERNS.filter((entry) => entry.pattern.test(haystack)).map(
      (entry) => entry.name,
    ),
  ]),
]

const isUnrelatedStack = (
  roleFocus: JobClassification["roleFocus"],
  technologies: string[],
  haystack: string,
): boolean => {
  // A job on a lane is on its own track: the languages a platform role
  // deploys, an annotator reviews, or a product manager's teams write say
  // nothing about whether the job belongs here.
  if (LANE_ROLE_FOCUS_VALUES.some((lane) => roleFocus.includes(lane))) {
    return false
  }

  const hasRelevantTech = technologies.some((tech) => RELEVANT_TECHNOLOGY_NAMES.has(tech))
  return hasRelevantTech
    ? false
    : UNRELATED_STACK_PATTERNS.some((pattern) => pattern.test(haystack))
}

// A software or lane signal means the title's non-tech word describes the domain, not the job.
const isUnrelatedRole = (title: string, roleFocus: JobClassification["roleFocus"]): boolean =>
  matchesAny(VOCABULARY.unrelatedRoleTitle, title) ||
  (matchesAny(VOCABULARY.nonTechTitle, title) &&
    !matchesAny(VOCABULARY.techTermTitle, title) &&
    !LISTED_ROLE_FOCUS_VALUES.some((focus) => roleFocus.includes(focus)))

/** The stack only weighs on the score: a Java or data engineer is still a tech job. */
export const shouldPersistClassifiedJob = (classification: JobClassification): boolean =>
  !classification.isUnrelatedRole

/** What the radar stores and keeps: ingest and the stored-job cleanup both ask here. */
export const isListedJob = (classification: JobClassification): boolean =>
  shouldPersistClassifiedJob(classification) &&
  LISTED_ROLE_FOCUS_VALUES.some((focus) => classification.roleFocus.includes(focus))

export const classifyJob = (input: ClassifyJobInput): JobClassification => {
  const title = foldText(input.title)
  const haystack = foldText(buildHaystack(input))
  const technologies = extractTechnologies(input, haystack)
  const roleFocus = classifyRoleFocus(title, haystack, technologies, input.source)

  return {
    technologies,
    seniority: classifySeniority(title, haystack),
    remotePolicy: classifyRemotePolicy(input),
    geography: classifyGeography(haystack),
    roleFocus,
    isUnrelatedStack: isUnrelatedStack(roleFocus, technologies, haystack),
    isUnrelatedRole: isUnrelatedRole(title, roleFocus),
    requiresRelocation: matchesAny(VOCABULARY.relocation, haystack),
  }
}
