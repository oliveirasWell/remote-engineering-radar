import {
  AI_ROLE_FOCUS,
  DATA_ANNOTATION_ROLE_FOCUS,
  FORWARD_DEPLOYED_ROLE_FOCUS,
  MOBILE_ROLE_FOCUS,
  PLATFORM_ROLE_FOCUS,
  PRODUCT_ROLE_FOCUS,
  REACT_ROLE_FOCUS,
  RECRUITING_ROLE_FOCUS,
  SOFTWARE_ROLE_FOCUS,
} from "../constants"
import { VOCABULARY } from "../vocabulary/vocabulary"
import { anyOf } from "./any-of"
import {
  AI_POSITIONS,
  AI_TITLE_VETOES,
  CLOUD_SUPPORT_MINIMUM,
  CLOUD_SUPPORT_TERMS,
  DEPLOYMENT_ENGINEER_TITLES,
  FORWARD_DEPLOYED_BODY_TERMS,
  FORWARD_DEPLOYED_POSITIONS,
  MOBILE_TERMS,
  MOBILE_TITLE_NAMES,
  NON_ENGINEERING_TITLE_VETOES,
  PRODUCT_POSITIONS,
  QA_POSITIONS,
  REACT_BODY_ANCHORS,
  REACT_SUPPORT_MINIMUM,
  REACT_SUPPORT_TERMS,
  REACT_TITLE_ANCHORS,
  REACT_TITLE_VETOES,
  RECRUITING_TITLE_VETOES,
} from "./constants"
import { titleAnchorOrBodyPlusN } from "./title-anchor-or-body-plus-n"
import { titleMatchesNone } from "./title-matches-none"
import type { LaneInput, LaneRoleFocus, LaneRule, LaneStrategy } from "./types"

const namesForwardDeployed = anyOf({
  terms: VOCABULARY.forwardDeployedTitle,
  titleOnly: true,
})
const namesDeploymentEngineer = anyOf({
  terms: DEPLOYMENT_ENGINEER_TITLES,
  titleOnly: true,
})
const describesForwardDeployed = anyOf({ terms: FORWARD_DEPLOYED_BODY_TERMS })

const isForwardDeployed: LaneRule = (input) =>
  namesForwardDeployed(input) || (namesDeploymentEngineer(input) && describesForwardDeployed(input))

/**
 * First lane whose rules all pass wins. Order is narrowest claim first: a
 * recruiting or product posting names its own job, "Applied AI Engineer" is
 * forward deployed before it is AI, and both precede annotation because that
 * lane also reads bodies, which ML postings fill with annotation work. A cloud
 * posting needs its tools, and React is what is left of the software jobs.
 * Adding a lane is one row here; adding a condition is one rule in that row.
 */
const LANE_STRATEGIES: readonly LaneStrategy[] = [
  {
    roleFocus: RECRUITING_ROLE_FOCUS,
    rules: [
      anyOf({ terms: VOCABULARY.recruitingTitle, titleOnly: true }),
      titleMatchesNone(RECRUITING_TITLE_VETOES),
    ],
  },
  {
    roleFocus: PRODUCT_ROLE_FOCUS,
    rules: [anyOf({ terms: VOCABULARY.productTitle, titleOnly: true })],
  },
  {
    roleFocus: FORWARD_DEPLOYED_ROLE_FOCUS,
    rules: [
      isForwardDeployed,
      anyOf({ terms: FORWARD_DEPLOYED_POSITIONS, titleOnly: true }),
      titleMatchesNone(NON_ENGINEERING_TITLE_VETOES),
    ],
  },
  {
    roleFocus: AI_ROLE_FOCUS,
    rules: [
      anyOf({ terms: VOCABULARY.aiTitle, titleOnly: true }),
      anyOf({ terms: AI_POSITIONS, titleOnly: true }),
      titleMatchesNone(AI_TITLE_VETOES),
    ],
  },
  {
    roleFocus: DATA_ANNOTATION_ROLE_FOCUS,
    rules: [
      anyOf({
        terms: [...VOCABULARY.annotationTitle, ...VOCABULARY.annotationText],
      }),
    ],
  },
  {
    roleFocus: PLATFORM_ROLE_FOCUS,
    rules: [
      anyOf({ terms: VOCABULARY.cloudOpsTitle, titleOnly: true }),
      anyOf({ terms: CLOUD_SUPPORT_TERMS, n: CLOUD_SUPPORT_MINIMUM }),
    ],
  },
  {
    roleFocus: MOBILE_ROLE_FOCUS,
    rules: [
      anyOf({ terms: MOBILE_TITLE_NAMES, titleOnly: true }),
      anyOf({ terms: MOBILE_TERMS }),
      titleMatchesNone([...QA_POSITIONS, ...PRODUCT_POSITIONS]),
    ],
  },
  {
    roleFocus: REACT_ROLE_FOCUS,
    rules: [
      titleMatchesNone(REACT_TITLE_VETOES),
      titleAnchorOrBodyPlusN({
        titleAnchors: REACT_TITLE_ANCHORS,
        bodyAnchors: REACT_BODY_ANCHORS,
        support: REACT_SUPPORT_TERMS,
        n: REACT_SUPPORT_MINIMUM,
      }),
    ],
  },
]

const allRulesPass = (lane: LaneStrategy, input: LaneInput): boolean =>
  lane.rules.every((rule) => rule(input))

/** Every value a lane can write, for the rules that ask "is this on a track?". */
export const LANE_ROLE_FOCUS_VALUES: readonly LaneRoleFocus[] = LANE_STRATEGIES.map(
  (lane) => lane.roleFocus,
)

/**
 * What the radar stores and lists: every lane, plus generic software jobs
 * (backend, fullstack, frontend) that have no chip of their own.
 */
export const LISTED_ROLE_FOCUS_VALUES = [SOFTWARE_ROLE_FOCUS, ...LANE_ROLE_FOCUS_VALUES] as const

export const laneRoleFocus = (input: LaneInput): LaneRoleFocus | undefined =>
  LANE_STRATEGIES.find((lane) => allRulesPass(lane, input))?.roleFocus
