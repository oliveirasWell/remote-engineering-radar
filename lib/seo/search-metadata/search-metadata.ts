import "server-only"
import type { Metadata } from "next"
import { messagesFor, type Locale, type Messages } from "@/lib/i18n/messages"
import { canonicalMetadata } from "../canonical-metadata/canonical-metadata"
import { MIN_INDEXABLE_JOBS } from "../constants"
import { filterCopy, type SearchView } from "../filter-copy"
import { filterJobCount } from "../filter-job-count"
import { singleIndexableFilter } from "../indexable-filter/indexable-filter"

const baseCopy = (view: SearchView, messages: Messages): { title: string; description?: string } =>
  view === "companies"
    ? { title: messages.seo.homeTitle }
    : { title: messages.jobs.metaTitle, description: messages.jobs.subtitle }

export const searchMetadata = async (
  view: SearchView,
  path: string,
  filters: Record<string, string | number | undefined>,
  locale: Locale,
): Promise<Metadata> => {
  const messages = messagesFor(locale)
  const isUnfiltered = Object.values(filters).every((value) => value === undefined)
  const filter = singleIndexableFilter(filters)
  const index =
    isUnfiltered || (filter !== undefined && (await filterJobCount(filter)) >= MIN_INDEXABLE_JOBS)

  return {
    ...baseCopy(view, messages),
    ...(filter ? filterCopy(view, filter, messages) : {}),
    ...canonicalMetadata(path, filters, index, locale),
  }
}
