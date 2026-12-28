import type { Metadata } from "next"
import { editorialFor } from "@/lib/i18n/editorial"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { canonicalMetadata } from "../canonical-metadata/canonical-metadata"

export const editorialMetadata =
  (path: string, page: "privacy" | "terms" | "contact") =>
  async ({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> => {
    const locale = await routeLocale(params)
    return {
      ...canonicalMetadata(path, {}, undefined, locale),
      title: messagesFor(locale).navigation[page],
      description: editorialFor(locale)[page].introduction,
    }
  }
