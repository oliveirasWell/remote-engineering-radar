import { TECHNOLOGY_PATTERNS } from "../constants"
import { VOCABULARY } from "../vocabulary/vocabulary"

/**
 * React the library, in a title: a poster who writes "React" there has chosen
 * the stack. "React Native" is deliberately included — it is still React.
 */
export const REACT_TITLE_ANCHORS = [/\breact\b/i] as const

/**
 * React the library, in a body. A bare "react" is the English verb, and
 * "work with React engineers" describes the neighbours, not the job.
 */
export const REACT_BODY_ANCHORS = [
  /\breact\s*\.?js\b/i,
  /\breact\s*native\b/i,
  /\breact\s*[+/,]/i,
  /\breact\s+and\b/i,
  // "work with React engineers" describes the neighbours, not the job.
  /\b(?:with|in|using)\s+react\b(?!\s+(?:engineers?|developers?))/i,
  /\b(?:with|in|using)\s+react\b(?!\s+(?:devs?|teams?))/i,
  /\breact\s+(?:application|applications|app|apps|component|components|codebase|ecosystem|hooks|stack)\b/i,
] as const

export const REACT_SUPPORT_TERMS = [
  /\breact\s*native\b/i,
  /\bjest\b/i,
  /\bmaterial[\s-]?ui\b|\bmui\b/i,
  /\btailwind\b/i,
  /\btypescript\b/i,
  /\bnext\s*\.?js\b/i,
  /\breact testing library\b|\b@testing-library\/react\b/i,
  /\bredux\b|\breact query\b|\btanstack query\b/i,
] as const

export const REACT_SUPPORT_MINIMUM = 3

/** A competing stack in the title outranks anything the body lists. */
export const REACT_TITLE_VETOES = [
  /\bangular\b/i,
  /\bvue\s*\.?js\b|\bvue\b/i,
  /\b\.net\b/i,
  /\bjava\b(?!script)/i,
  /\bdata\s+engineer(?:ing)?\b/i,
] as const

/** The cloud half of the shared technology vocabulary, reused verbatim. */
export const CLOUD_SUPPORT_TERMS = TECHNOLOGY_PATTERNS.filter(
  (entry) => entry.kind === "cloud",
).map((entry) => entry.pattern)

export const CLOUD_SUPPORT_MINIMUM = 2

/** A title that names mobile work. The posting must still name a platform. */
export const MOBILE_TITLE_NAMES = [
  /\bmobile\b/i,
  /\bios\b/i,
  /\bandroid\b/i,
  /\breact\s*native\b/i,
  /\bflutter\b/i,
] as const

/**
 * React Native and Flutter are absent on purpose: a cross-platform framework
 * says what the job is built with, not that the job targets a phone.
 */
export const MOBILE_TERMS = [/\bios\b/i, /\bandroid\b/i] as const

/**
 * Titles that name recruiting as the product or team rather than the job:
 * "Software Engineer, Recruiting Platform", "Product Marketing Manager -
 * Recruitment Cloud". Narrow on purpose: "Recruiter, Product & Engineering"
 * stays a recruiter.
 */
export const RECRUITING_TITLE_VETOES = [
  /\bengineers?\b/i,
  /\bdeveloper\b|\bdesenvolvedor/i,
  /\bdesigner\b/i,
  /\bmarketing\b/i,
  /\bbrand\b/i,
  // "Recrutador de Clientes" recruits buyers: a sales role (Jooble, 2026-11-20).
  /\bde\s+clientes\b/i,
  // "Operations Manager, ... Talent Acquisition" names the team, not the job.
  /\boperations\s+manager\b/i,
] as const

/** Positions that test software rather than build it. */
export const QA_POSITIONS = [
  /\bqa\b|\bsdet\b/i,
  // Alone, "quality assurance" is mostly audit and compliance work.
  /\bquality\s+assurance\s+(?:engineer|analyst|tester|automation)|\banalista\s+de\s+quality\s+assurance\b/i,
  /\btest(?:ing)?\s+(?:engineer|analyst|automation)\b/i,
] as const

/** Positions that own or design a product rather than build it. */
export const PRODUCT_POSITIONS = [...VOCABULARY.productTitle, /\bproduct\s+designer\b/i] as const

const ENGINEERING_POSITIONS = [
  /\b(?:engineers?|developers?|architects?)\b/i,
  /\bengineering\s+(?:manager|lead|director)\b/i,
  /\b(?:engenheir[oa]|desenvolvedor|arquitet[oa])/i,
] as const

export const FORWARD_DEPLOYED_POSITIONS = [...ENGINEERING_POSITIONS, /\bfde\b/i] as const

export const AI_POSITIONS = [...ENGINEERING_POSITIONS, /\bscientists?\b|\bcientista\b/i] as const

/** Often IT device or release work, so the body has to say otherwise. */
export const DEPLOYMENT_ENGINEER_TITLES = [/\bdeployment\s+engineers?\b/i] as const

export const FORWARD_DEPLOYED_BODY_TERMS = [
  ...VOCABULARY.aiTitle,
  /\bcustomer(?:[-\s]facing)?\s+deployments?\b/i,
  /\bdeploy\w*\s+(?:\w+\s+){0,3}(?:for|with|at)\s+customers\b/i,
] as const

/**
 * Titles that name an engineer or a model without being the engineer:
 * "Recruiter, ML Engineers", "AI Sales Engineer", "AI Trainer - Developer".
 */
export const NON_ENGINEERING_TITLE_VETOES = [
  ...VOCABULARY.unrelatedRoleTitle,
  ...VOCABULARY.annotationTitle,
  /\brecruiters?\b|\bsourcers?\b|\brecrutador/i,
  /\bdesigner\b/i,
  /\btrainer\b/i,
  /\bpre[-\s]?sales\b|\bengenheir[oa]\s+de\s+vendas\b/i,
] as const

const AI_TERM = VOCABULARY.aiTitle.map(({ source }) => source).join("|")

/**
 * Whichever comes first names the job: "ML Platform Engineer" is AI, while
 * "Platform Engineer, AI" runs infrastructure for an AI team.
 */
const CLOUD_OPS_BEFORE_AI = VOCABULARY.cloudOpsTitle.map(
  ({ source }) => new RegExp(`^(?:(?!${AI_TERM}).)*(?:${source})`, "i"),
)

export const AI_TITLE_VETOES = [
  ...NON_ENGINEERING_TITLE_VETOES,
  ...CLOUD_OPS_BEFORE_AI,
  ...QA_POSITIONS,
  ...REACT_TITLE_ANCHORS,
] as const
