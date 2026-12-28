// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { CONTACT_EMAIL, REPOSITORY_URL } from "@/components/site/constants"
import { editorialFor } from "@/lib/i18n/editorial"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { CONTACT_PATH, TERMS_PATH } from "@/lib/seo/constants"
import ContactPage, { generateMetadata as contactMetadata } from "./contact/page"
import TermsPage, { generateMetadata as termsMetadata } from "./terms/page"

vi.mock("@/lib/db/client", () => {
  throw new Error("Static legal routes must not import the database")
})

const PAGES = [
  { page: "terms", path: TERMS_PATH, Page: TermsPage, generateMetadata: termsMetadata },
  { page: "contact", path: CONTACT_PATH, Page: ContactPage, generateMetadata: contactMetadata },
] as const

const CASES = PAGES.flatMap((route) => LOCALES.map((locale) => ({ ...route, locale })))

describe("legal pages", () => {
  it.each(CASES)("renders every section of $page in $locale", ({ page, Page, locale }) => {
    const document = editorialFor(locale)[page]
    render(
      <I18nProvider locale={locale}>
        <Page />
      </I18nProvider>,
    )

    expect(screen.getByRole("heading", { level: 1, name: document.title })).toBeInTheDocument()
    expect(screen.getByText(document.introduction)).toBeInTheDocument()
    for (const section of document.sections) {
      expect(screen.getByRole("heading", { level: 2, name: section.title })).toBeInTheDocument()
      for (const paragraph of section.paragraphs) {
        expect(screen.getByText(paragraph)).toBeInTheDocument()
      }
    }
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    )
  })

  it.each(LOCALES)("links the public issue tracker from contact in %s", (locale) => {
    const [link] = editorialFor(locale).contact.sections.flatMap((section) => section.links ?? [])
    render(
      <I18nProvider locale={locale}>
        <ContactPage />
      </I18nProvider>,
    )

    const issues = screen.getByRole("link", { name: link.label })
    expect(issues).toHaveAttribute("href", `${REPOSITORY_URL}/issues`)
    expect(issues).toHaveAttribute("target", "_blank")
    expect(issues).toHaveAttribute("rel", "noreferrer")
  })

  it.each(CASES)(
    "publishes an indexable canonical with hreflang for $page in $locale",
    async ({ page, path, generateMetadata, locale }) => {
      await expect(
        generateMetadata({ params: Promise.resolve({ lang: locale }) }),
      ).resolves.toMatchObject({
        title: messagesFor(locale).navigation[page],
        description: editorialFor(locale)[page].introduction,
        alternates: {
          canonical: localizedPath(locale, path),
          languages: { en: path, "pt-BR": `/pt-BR${path}`, "x-default": path },
        },
        robots: { index: true, follow: true },
      })
    },
  )
})
