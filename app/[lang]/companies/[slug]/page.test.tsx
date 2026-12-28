// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { TEST_REPORT_COMPANY, TEST_REPORT_JOB } from "@/components/report/test-fixtures"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { messagesFor } from "@/lib/i18n/messages"
import { getCompanyProfileData } from "@/lib/report/get-company-profile-data"
import { resolvePageSection } from "@/test/render-helpers/resolve-page-section"
import CompanyPage, { generateMetadata } from "./page"

vi.mock("@/lib/report/get-company-profile-data", () => ({ getCompanyProfileData: vi.fn() }))

vi.mock("@/lib/newsletter/newsletter-enabled/newsletter-enabled", () => ({
  newsletterEnabled: () => true,
}))

const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }
const PATH = `/companies/${TEST_REPORT_COMPANY.slug}`
const PARAMS = Promise.resolve({ lang: "pt-BR", slug: TEST_REPORT_COMPANY.slug })
const PROFILE = {
  company: TEST_REPORT_COMPANY,
  signalDescriptions: TEST_REPORT_COMPANY.signalDescriptions,
  technologies: ["React"],
  countries: ["brazil" as const],
  jobs: [TEST_REPORT_JOB],
}

describe("CompanyPage", () => {
  it.each([
    () => generateMetadata({ params: PARAMS }),
    () => resolvePageSection(CompanyPage({ params: PARAMS })),
  ])("is a 404 for an unknown company or one without active jobs (%#)", async (read) => {
    vi.mocked(getCompanyProfileData).mockResolvedValue(null)

    await expect(read()).rejects.toMatchObject(NOT_FOUND)
  })

  it("shows the stored company, its signals, facets, and jobs", async () => {
    vi.mocked(getCompanyProfileData).mockResolvedValue(PROFILE)
    const { companyCard, countries } = messagesFor("pt-BR")

    render(
      <I18nProvider locale="pt-BR">
        {await resolvePageSection(CompanyPage({ params: PARAMS }))}
      </I18nProvider>,
    )

    expect(
      screen.getByRole("heading", { level: 1, name: TEST_REPORT_COMPANY.name }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: companyCard.viewCompany })).toHaveAttribute(
      "href",
      TEST_REPORT_COMPANY.websiteUrl,
    )
    expect(
      screen.getByRole("region", { name: messagesFor("pt-BR").newsletter.contexts.company.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(countries.brazil)).toBeInTheDocument()
    expect(screen.getByText(TEST_REPORT_COMPANY.signalDescriptions[0])).toBeInTheDocument()
    expect(screen.getByRole("link", { name: TEST_REPORT_JOB.title })).toHaveAttribute(
      "href",
      localizedPath("pt-BR", `/jobs/${TEST_REPORT_JOB.id}`),
    )
  })

  it("omits a website that is not a safe link", async () => {
    vi.mocked(getCompanyProfileData).mockResolvedValue({
      ...PROFILE,
      company: { ...TEST_REPORT_COMPANY, websiteUrl: "javascript:alert(1)" },
    })

    render(
      <I18nProvider locale="pt-BR">
        {await resolvePageSection(CompanyPage({ params: PARAMS }))}
      </I18nProvider>,
    )

    expect(
      screen.queryByRole("link", { name: messagesFor("pt-BR").companyCard.viewCompany }),
    ).not.toBeInTheDocument()
  })

  it("names its canonical URL and every language version", async () => {
    vi.mocked(getCompanyProfileData).mockResolvedValue(PROFILE)

    await expect(generateMetadata({ params: PARAMS })).resolves.toMatchObject({
      title: messagesFor("pt-BR").companies.metaTitle(TEST_REPORT_COMPANY.name),
      alternates: {
        canonical: localizedPath("pt-BR", PATH),
        languages: { en: PATH, "pt-BR": `/pt-BR${PATH}` },
      },
    })
  })
})
