// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { CONTACT_EMAIL, REPOSITORY_URL } from "@/components/site/constants"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { editorialFor } from "@/lib/i18n/editorial"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { CONTACT_PATH } from "@/lib/seo/constants"
import ContactPage, { generateMetadata } from "./page"

vi.mock("@/lib/db/client", () => {
  throw new Error("The static contact route must not import the database")
})

describe("ContactPage", () => {
  it.each(LOCALES)("renders every section and the contact address in %s", (locale) => {
    const { contact } = editorialFor(locale)
    render(
      <I18nProvider locale={locale}>
        <ContactPage />
      </I18nProvider>,
    )

    expect(screen.getByRole("heading", { name: contact.title })).toBeInTheDocument()
    expect(screen.getByText(contact.introduction)).toBeInTheDocument()
    for (const section of contact.sections) {
      expect(screen.getByRole("heading", { name: section.title })).toBeInTheDocument()
      for (const paragraph of section.paragraphs) {
        expect(screen.getByText(paragraph)).toBeInTheDocument()
      }
    }
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    )
    const issues = screen.getByRole("link", { name: contact.issuesLabel })
    expect(issues).toHaveAttribute("href", `${REPOSITORY_URL}/issues`)
    expect(issues).toHaveAttribute("target", "_blank")
    expect(issues).toHaveAttribute("rel", "noreferrer")
  })

  it.each(LOCALES)("publishes an indexable canonical with hreflang in %s", async (locale) => {
    await expect(
      generateMetadata({ params: Promise.resolve({ lang: locale }) }),
    ).resolves.toMatchObject({
      title: messagesFor(locale).navigation.contact,
      description: editorialFor(locale).contact.introduction,
      alternates: {
        canonical: localizedPath(locale, CONTACT_PATH),
        languages: {
          en: CONTACT_PATH,
          "pt-BR": `/pt-BR${CONTACT_PATH}`,
          "x-default": CONTACT_PATH,
        },
      },
      robots: { index: true, follow: true },
    })
  })
})
