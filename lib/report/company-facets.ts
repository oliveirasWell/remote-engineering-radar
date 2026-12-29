import { JOB_COUNTRY_FILTER_OPTIONS, type JobCountrySlug } from "@/lib/jobs/constants"

const TOP_FACETS = 5

const COUNTRY_SLUGS: ReadonlySet<string> = new Set(
  JOB_COUNTRY_FILTER_OPTIONS.map((option) => option.slug),
)

const isCountrySlug = (value: string): value is JobCountrySlug => COUNTRY_SLUGS.has(value)

export const mostFrequent = <T extends string>(values: T[]): T[] =>
  [...Map.groupBy(values, (value) => value)]
    .sort(([left, a], [right, b]) => b.length - a.length || left.localeCompare(right))
    .slice(0, TOP_FACETS)
    .map(([value]) => value)

export const topCompanies = (employers: { name: string; slug: string }[]) => {
  const bySlug = Map.groupBy(employers, (company) => company.slug)
  return mostFrequent(employers.map((company) => company.slug)).map((slug) => {
    const rows = bySlug.get(slug)!
    return { name: rows[0].name, slug, openJobs: rows.length }
  })
}

export const companyFacets = (jobs: { technologies: string[]; countries: string[] }[]) => ({
  technologies: mostFrequent(jobs.flatMap((job) => job.technologies)),
  countries: mostFrequent(jobs.flatMap((job) => job.countries).filter(isCountrySlug)),
})
