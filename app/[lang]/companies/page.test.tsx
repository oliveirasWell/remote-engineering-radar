// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { TEST_REPORT_COMPANY } from "@/components/report/test-fixtures"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { getCompanyDirectoryData } from "@/lib/report/get-company-directory-data"
import CompaniesPage, { generateMetadata } from "./page"

vi.mock("@/lib/report/get-company-directory-data", () => ({ getCompanyDirectoryData: vi.fn() }))
vi.mock("@/lib/report/report-database-configured", () => ({
  reportDatabaseConfigured: () => true,
}))

const PATH = `/companies/${TEST_REPORT_COMPANY.slug}`

describe.each(LOCALES)("CompaniesPage in %s", (lang) => {
  const params = Promise.resolve({ lang })

  it("links each company to its page with its facets", async () => {
    vi.mocked(getCompanyDirectoryData).mockResolvedValue([
      {
        ...TEST_REPORT_COMPANY,
        openEngineeringJobs: 2,
        technologies: ["React"],
        countries: ["brazil"],
      },
    ])
    const { home, countries } = messagesFor(lang)

    render(<I18nProvider locale={lang}>{await CompaniesPage({ params })}</I18nProvider>)

    expect(screen.getByRole("link", { name: TEST_REPORT_COMPANY.name })).toHaveAttribute(
      "href",
      localizedPath(lang, PATH),
    )
    expect(screen.getByText(home.openRoles(2))).toBeInTheDocument()
    expect(screen.getByText(`React · ${countries.brazil}`)).toBeInTheDocument()
  })

  it("offers the job list when no company has open roles", async () => {
    vi.mocked(getCompanyDirectoryData).mockResolvedValue([])

    render(<I18nProvider locale={lang}>{await CompaniesPage({ params })}</I18nProvider>)

    expect(screen.getByRole("link", { name: messagesFor(lang).report.browseJobs })).toHaveAttribute(
      "href",
      localizedPath(lang, "/jobs"),
    )
  })

  it("names its canonical URL and every language version", async () => {
    await expect(generateMetadata({ params })).resolves.toMatchObject({
      title: messagesFor(lang).companies.title,
      alternates: {
        canonical: localizedPath(lang, "/companies"),
        languages: { en: "/companies", "pt-BR": "/pt-BR/companies" },
      },
      robots: { index: true },
    })
  })
})
