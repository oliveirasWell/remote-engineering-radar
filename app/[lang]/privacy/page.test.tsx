// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { afterEach } from "vitest"
import { CONTACT_EMAIL } from "@/components/site/constants"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { LOCALE_COOKIE, LOCALES } from "@/lib/i18n/messages"
import { editorialFor } from "@/lib/i18n/editorial"
import PrivacyPage from "./page"

const TEST_MEASUREMENT_ID = "G-TESTMEASURE1"
const AD_OPT_OUT_URLS = ["https://adssettings.google.com", "https://www.aboutads.info/choices/"]

vi.mock("@/lib/db/client", () => {
  throw new Error("The static privacy route must not import the database")
})

describe("PrivacyPage", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(LOCALES)("discloses AdSense, opt-outs, data rights, and contact in %s", (locale) => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", TEST_MEASUREMENT_ID)
    render(
      <I18nProvider locale={locale}>
        <PrivacyPage />
      </I18nProvider>,
    )

    expect(screen.getAllByText(/AdSense/)).not.toHaveLength(0)
    expect(screen.getAllByText(/LGPD.*GDPR/)).not.toHaveLength(0)
    for (const href of AD_OPT_OUT_URLS) {
      expect(screen.getByRole("link", { name: new RegExp(new URL(href).host) })).toHaveAttribute(
        "href",
        href,
      )
    }
    expect(screen.getByText(LOCALE_COOKIE)).toBeInTheDocument()
    expect(screen.getByText(TEST_MEASUREMENT_ID)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    )
  })

  it("omits the measurement id when analytics is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "")
    render(
      <I18nProvider locale="en">
        <PrivacyPage />
      </I18nProvider>,
    )

    expect(screen.queryByText(editorialFor("en").privacy.analyticsLabel)).not.toBeInTheDocument()
    expect(screen.getByText(LOCALE_COOKIE)).toBeInTheDocument()
  })
})
