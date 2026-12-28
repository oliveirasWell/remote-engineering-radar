import type { JOB_SENIORITY_LEVELS } from "@/lib/classification/constants"
import type { JobFocusSlug } from "@/lib/jobs/constants"
import type { CompanyKind } from "@/lib/companies/constants"
import type { Company } from "@/lib/companies/types"
import type { JobCountrySlug } from "@/lib/jobs/constants"

export type ReportJobCard = {
  id: string
  title: string
  companyName: string | null
  companyId: string
  technologies: string[]
  location: string | null
  remotePolicy: string | null
  score: number
  postedAt: Date | null
  url: string
  clickCount: number
}

export type CompanyDetails = {
  signalDescriptions: string[]
  signalSourceUrls: string[]
  jobs: ReportJobCard[]
}

export type ReportJobCompany = Pick<Company, "id" | "name" | "slug" | "websiteUrl" | "logoUrl">

/** A jobs-page or API listing: the card plus the fields the API exposes. */
export type ReportJobListing = ReportJobCard & {
  seniority: string | null
  company: ReportJobCompany | null
}

/** The detail page quotes the listing and explains why the job scored. */
export type ReportJobDetail = ReportJobListing & {
  reasons: string[]
  description: string | null
  source: string
  countries: string[]
}

export type ReportCompanyCard = {
  id: string
  name: string
  slug: string
  hiringScore: number
  kind: CompanyKind
  summary: string
  signalDescriptions: string[]
  websiteUrl: string | null
  openEngineeringJobs: number
}

type CompanyFacets = {
  technologies: string[]
  countries: JobCountrySlug[]
}

export type CompanyDirectoryItem = CompanyFacets & {
  id: string
  name: string
  slug: string
  kind: CompanyKind
  openJobs: number
}

export type CompanyProfile = CompanyFacets & {
  company: Pick<Company, "name" | "slug" | "websiteUrl">
  signalDescriptions: string[]
  jobs: ReportJobCard[]
}

export type HubStats = CompanyFacets & {
  total: number
  companies: { name: string; slug: string; openJobs: number }[]
}

export type LatestIngest = {
  newJobs: number
  completedAt: Date
}

export type WeeklyReport = {
  /** ISO week, such as 2026-W37. */
  week: string
  /** Monday 00:00 UTC. */
  start: Date
  inProgress: boolean
  total: number
  companyCount: number
  companies: HubStats["companies"]
  technologies: string[]
  countries: HubStats["countries"]
  focus: { slug: JobFocusSlug; count: number }[]
  seniority: { slug: (typeof JOB_SENIORITY_LEVELS)[number]; count: number }[]
}
