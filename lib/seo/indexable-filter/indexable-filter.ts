import { JOB_SENIORITY_LEVELS } from "@/lib/classification/constants"
import {
  JOB_COUNTRY_FILTER_OPTIONS,
  JOB_FOCUS_FILTER_OPTIONS,
  type JobCountrySlug,
  type JobFocusSlug,
} from "@/lib/jobs/constants"

type JobSeniority = (typeof JOB_SENIORITY_LEVELS)[number]

export type IndexableFilter =
  | { country: JobCountrySlug; focus?: undefined; seniority?: undefined }
  | { country?: undefined; focus: JobFocusSlug; seniority?: undefined }
  | { country?: undefined; focus?: undefined; seniority: JobSeniority }

/** Every single-filter view search engines may see, if it has enough jobs. */
export const INDEXABLE_FILTERS: readonly IndexableFilter[] = [
  ...JOB_COUNTRY_FILTER_OPTIONS.map(({ slug }) => ({ country: slug })),
  ...JOB_FOCUS_FILTER_OPTIONS.map(({ slug }) => ({ focus: slug })),
  ...JOB_SENIORITY_LEVELS.map((seniority) => ({ seniority })),
]

/**
 * The view's filter when it is exactly one country, focus, or seniority and
 * nothing else; combinations and extra filters are never indexed.
 */
export const singleIndexableFilter = (
  filters: Record<string, string | number | undefined>,
): IndexableFilter | undefined => {
  const { country, focus, seniority, ...rest } = filters
  return Object.values(rest).some((value) => value !== undefined)
    ? undefined
    : INDEXABLE_FILTERS.find(
        (filter) =>
          filter.country === country && filter.focus === focus && filter.seniority === seniority,
      )
}
