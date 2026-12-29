import type { Metadata } from "next"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/messages"

export const withQuery = (path: string, filters: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams(
    Object.entries(filters)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, String(value)]),
  ).toString()
  return search ? `${path}?${search}` : path
}

export const canonicalMetadata = (
  path: string,
  filters: Record<string, string | number | undefined> = {},
  index?: boolean,
  locale: Locale = DEFAULT_LOCALE,
): Metadata => {
  const sharedPath = withQuery(path, filters)
  return {
    alternates: {
      canonical: localizedPath(locale, sharedPath),
      languages: {
        ...Object.fromEntries(
          LOCALES.map((language) => [language, localizedPath(language, sharedPath)]),
        ),
        "x-default": localizedPath(DEFAULT_LOCALE, sharedPath),
      },
    },
    robots: { index: index ?? sharedPath === path, follow: true },
  }
}
