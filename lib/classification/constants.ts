export const TECHNOLOGY_PATTERNS = [
  { name: "React Native", kind: "focus", pattern: /\breact\s*native\b/i },
  { name: "React", kind: "focus", pattern: /\breact\b(?!\s*native)/i },
  {
    name: "TypeScript",
    kind: "focus",
    pattern: /\btypescript\b|\bts\b(?=[\s,./|]|$)/i,
  },
  { name: "Node.js", kind: "focus", pattern: /\bnode\.?js\b|\bnodejs\b/i },
  { name: "GraphQL", kind: "focus", pattern: /\bgraphql\b/i },
  { name: "Apollo", kind: "focus", pattern: /\bapollo\b/i },
  { name: "Jest", kind: "focus", pattern: /\bjest\b/i },
  {
    name: "React Testing Library",
    kind: "focus",
    pattern: /\breact testing library\b|\b@testing-library\/react\b/i,
  },
  { name: "Expo", kind: "focus", pattern: /\bexpo\b/i },
  { name: "AWS", kind: "cloud", pattern: /\baws\b|\bamazon web services\b/i },
  { name: "Kubernetes", kind: "cloud", pattern: /\bkubernetes\b|\bk8s\b/i },
  { name: "Terraform", kind: "cloud", pattern: /\bterraform\b/i },
  { name: "Docker", kind: "cloud", pattern: /\bdocker\b/i },
  { name: "Azure", kind: "cloud", pattern: /\bazure\b/i },
  { name: "GCP", kind: "cloud", pattern: /\bgcp\b|\bgoogle cloud\b/i },
  { name: "Ansible", kind: "cloud", pattern: /\bansible\b/i },
] as const

export const TECHNOLOGY_NAMES = TECHNOLOGY_PATTERNS.map((entry) => entry.name)

const namesOfKind = (kind: (typeof TECHNOLOGY_PATTERNS)[number]["kind"]) =>
  TECHNOLOGY_PATTERNS.filter((entry) => entry.kind === kind).map((entry) => entry.name)

export const FOCUS_TECHNOLOGY_NAMES = namesOfKind("focus")

export const CLOUD_TECHNOLOGY_NAMES = namesOfKind("cloud")

export const RELEVANT_TECHNOLOGY_NAMES: ReadonlySet<string> = new Set(FOCUS_TECHNOLOGY_NAMES)

export const JOB_SENIORITY_LEVELS = ["junior", "mid", "senior", "staff", "principal"] as const

export const JOB_REMOTE_POLICIES = ["remote", "hybrid", "onsite"] as const

export const PLATFORM_ROLE_FOCUS = "platform" as const

export const DATA_ANNOTATION_ROLE_FOCUS = "annotation" as const

export const SOFTWARE_ROLE_FOCUS = "software" as const

export const RECRUITING_ROLE_FOCUS = "recruiting" as const

export const PRODUCT_ROLE_FOCUS = "product" as const

export const AI_ROLE_FOCUS = "ai" as const

export const FORWARD_DEPLOYED_ROLE_FOCUS = "forward_deployed" as const

export const REACT_ROLE_FOCUS = "react" as const

export const MOBILE_ROLE_FOCUS = "mobile" as const

export const UNRELATED_STACK_PATTERNS = [
  /\bdata engineer(?:ing)?\b|\betl\b|\bspark\b|\bairflow\b/i,
  /\bqa engineer\b|\bquality assurance\b|\btest automation engineer\b/i,
  /\bandroid\b/i,
  /\bios\b/i,
  /\bswift\b|\bkotlin\b|\bjava\b(?!script)/i,
  /\bruby on rails\b|\b\.net\b|\bc#\b|\bgolang\b|\bgo engineer\b/i,
] as const
