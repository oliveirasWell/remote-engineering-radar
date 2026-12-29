import { TECHNOLOGY_PATTERNS } from "../constants"
import { VOCABULARY } from "../vocabulary/vocabulary"

export const REACT_TITLE_ANCHORS = [/\breact\b/i] as const

export const REACT_BODY_ANCHORS = [
  /\breact\s*\.?js\b/i,
  /\breact\s*native\b/i,
  /\breact\s*[+/,]/i,
  /\breact\s+and\b/i,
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

export const REACT_TITLE_VETOES = [
  /\bangular\b/i,
  /\bvue\s*\.?js\b|\bvue\b/i,
  /\b\.net\b/i,
  /\bjava\b(?!script)/i,
  /\bdata\s+engineer(?:ing)?\b/i,
] as const

export const CLOUD_SUPPORT_TERMS = TECHNOLOGY_PATTERNS.filter(
  (entry) => entry.kind === "cloud",
).map((entry) => entry.pattern)

export const CLOUD_SUPPORT_MINIMUM = 2

export const MOBILE_TITLE_NAMES = [
  /\bmobile\b/i,
  /\bios\b/i,
  /\bandroid\b/i,
  /\breact\s*native\b/i,
  /\bflutter\b/i,
] as const

export const MOBILE_TERMS = [/\bios\b/i, /\bandroid\b/i] as const

export const RECRUITING_TITLE_VETOES = [
  /\bengineers?\b/i,
  /\bdeveloper\b|\bdesenvolvedor/i,
  /\bdesigner\b/i,
  /\bmarketing\b/i,
  /\bbrand\b/i,
  /\bde\s+clientes\b/i,
  /\boperations\s+manager\b/i,
] as const

export const QA_POSITIONS = [
  /\bqa\b|\bsdet\b/i,
  /\bquality\s+assurance\s+(?:engineer|analyst|tester|automation)|\banalista\s+de\s+quality\s+assurance\b/i,
  /\btest(?:ing)?\s+(?:engineer|analyst|automation)\b/i,
] as const

export const PRODUCT_POSITIONS = [...VOCABULARY.productTitle, /\bproduct\s+designer\b/i] as const

const ENGINEERING_POSITIONS = [
  /\b(?:engineers?|developers?|architects?)\b/i,
  /\bengineering\s+(?:manager|lead|director)\b/i,
  /\b(?:engenheir[oa]|desenvolvedor|arquitet[oa])/i,
] as const

export const FORWARD_DEPLOYED_POSITIONS = [...ENGINEERING_POSITIONS, /\bfde\b/i] as const

export const AI_POSITIONS = [...ENGINEERING_POSITIONS, /\bscientists?\b|\bcientista\b/i] as const

export const DEPLOYMENT_ENGINEER_TITLES = [/\bdeployment\s+engineers?\b/i] as const

export const FORWARD_DEPLOYED_BODY_TERMS = [
  ...VOCABULARY.aiTitle,
  /\bcustomer(?:[-\s]facing)?\s+deployments?\b/i,
  /\bdeploy\w*\s+(?:\w+\s+){0,3}(?:for|with|at)\s+customers\b/i,
] as const

export const NON_ENGINEERING_TITLE_VETOES = [
  ...VOCABULARY.unrelatedRoleTitle,
  ...VOCABULARY.annotationTitle,
  /\brecruiters?\b|\bsourcers?\b|\brecrutador/i,
  /\bdesigner\b/i,
  /\btrainer\b/i,
  /\bpre[-\s]?sales\b|\bengenheir[oa]\s+de\s+vendas\b/i,
] as const

const AI_TERM = VOCABULARY.aiTitle.map(({ source }) => source).join("|")

const CLOUD_OPS_BEFORE_AI = VOCABULARY.cloudOpsTitle.map(
  ({ source }) => new RegExp(`^(?:(?!${AI_TERM}).)*(?:${source})`, "i"),
)

export const AI_TITLE_VETOES = [
  ...NON_ENGINEERING_TITLE_VETOES,
  ...CLOUD_OPS_BEFORE_AI,
  ...QA_POSITIONS,
  ...REACT_TITLE_ANCHORS,
] as const
