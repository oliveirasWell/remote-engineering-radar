// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { CONTACT_EMAIL, REPOSITORY_URL } from "@/components/site/constants"
import { editorialFor } from "@/lib/i18n/editorial"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { CONTACT_PATH, PRIVACY_PATH, TERMS_PATH } from "@/lib/seo/constants"
import ContactPage, { generateMetadata as contactMetadata } from "./contact/page"
import { generateMetadata as privacyMetadata } from "./privacy/page"
import TermsPage, { generateMetadata as termsMetadata } from "./terms/page"

vi.mock("@/lib/db/client", () => {
  throw new Error("Static legal routes must not import the database")
})

const METADATA = [
  { page: "privacy", path: PRIVACY_PATH, generateMetadata: privacyMetadata },
  { page: "terms", path: TERMS_PATH, generateMetadata: termsMetadata },
  { page: "contact", path: CONTACT_PATH, generateMetadata: contactMetadata },
] as const

describe("legal pages", () => {
  it.each([
    { page: "terms", Page: TermsPage },
    { page: "contact", Page: ContactPage },
  ] as const)("renders $page with the contact email", ({ page, Page }) => {
    render(
      <I18nProvider locale="pt-BR">
        <Page />
      </I18nProvider>,
    )

    expect(
      screen.getByRole("heading", { level: 1, name: editorialFor("pt-BR")[page].title }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    )
  })

  it.each(LOCALES)("links the issue tracker from contact in %s", (locale) => {
    render(
      <I18nProvider locale={locale}>
        <ContactPage />
      </I18nProvider>,
    )

    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      `${REPOSITORY_URL}/issues`,
    )
  })

  it.each(METADATA)(
    "publishes canonical metadata for $page",
    async ({ page, path, generateMetadata }) => {
      await expect(
        generateMetadata({ params: Promise.resolve({ lang: "pt-BR" }) }),
      ).resolves.toMatchObject({
        title: messagesFor("pt-BR").navigation[page],
        description: editorialFor("pt-BR")[page].introduction,
        alternates: { canonical: `/pt-BR${path}` },
        robots: { index: true, follow: true },
      })
    },
  )
})
