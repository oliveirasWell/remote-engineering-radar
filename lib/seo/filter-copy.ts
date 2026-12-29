import type { Messages } from "@/lib/i18n/messages"
import type { IndexableFilter } from "./indexable-filter/indexable-filter"

export type SearchView = "companies" | "jobs"

export const filterCopy = (
  view: SearchView,
  filter: IndexableFilter,
  { seo, countries, focus: tracks, seniority: levels }: Messages,
) => {
  if (filter.seniority) {
    const level = levels[filter.seniority]
    return {
      title: seo.seniorityJobsTitle(level),
      description: seo.seniorityJobsDescription(level),
    }
  }
  if (filter.country) {
    const place = countries[filter.country]
    return view === "companies"
      ? {
          title: seo.countryCompaniesTitle(place),
          description: seo.countryCompaniesDescription(place),
        }
      : {
          title: seo.countryJobsTitle(place),
          description: seo.countryJobsDescription(place),
        }
  }
  const track = tracks[filter.focus]
  return view === "companies"
    ? {
        title: seo.focusCompaniesTitle(track),
        description: seo.focusCompaniesDescription(track),
      }
    : {
        title: seo.focusJobsTitle(track),
        description: seo.focusJobsDescription(track),
      }
}
