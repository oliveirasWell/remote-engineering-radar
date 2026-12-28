// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { CONTACT_EMAIL } from "@/components/site/constants"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { editorialFor } from "@/lib/i18n/editorial"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { TERMS_PATH } from "@/lib/seo/constants"
import TermsPage, { generateMetadata } from "./page"

vi.mock("@/lib/db/client", () => {
  throw new Error("The static terms route must not import the database")
})

describe("TermsPage", () => {
  it.each(LOCALES)("renders every section and the contact address in %s", (locale) => {
    const { terms } = editorialFor(locale)
    render(
      <I18nProvider locale={locale}>
        <TermsPage />
      </I18nProvider>,
    )

    expect(screen.getByRole("heading", { name: terms.title })).toBeInTheDocument()
    expect(screen.getByText(terms.introduction)).toBeInTheDocument()
    for (const section of terms.sections) {
      expect(screen.getByRole("heading", { name: section.title })).toBeInTheDocument()
      for (const paragraph of section.paragraphs) {
        expect(screen.getByText(paragraph)).toBeInTheDocument()
      }
    }
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    )
  })

  it.each(LOCALES)("publishes an indexable canonical with hreflang in %s", async (locale) => {
    await expect(
      generateMetadata({ params: Promise.resolve({ lang: locale }) }),
    ).resolves.toMatchObject({
      title: messagesFor(locale).navigation.terms,
      description: editorialFor(locale).terms.introduction,
      alternates: {
        canonical: localizedPath(locale, TERMS_PATH),
        languages: {
          en: TERMS_PATH,
          "pt-BR": `/pt-BR${TERMS_PATH}`,
          "x-default": TERMS_PATH,
        },
      },
      robots: { index: true, follow: true },
    })
  })
})
