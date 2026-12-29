// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { TEST_REPORT_COMPANY, TEST_REPORT_JOB } from "@/components/report/test-fixtures"
import { getCompaniesPageData } from "@/lib/report/get-companies-page-data"
import { EN_MESSAGES } from "@/lib/i18n/messages"
import { EN_ROUTE_PARAMS } from "./i18n-fixtures"
import Home, { generateMetadata } from "./page"

vi.mock("@/lib/report/get-companies-page-data", () => ({
  getCompaniesPageData: vi.fn(),
}))
vi.mock("@/lib/report/get-newest-jobs", () => ({
  getNewestJobs: vi.fn(async () => ({ jobs: [], total: 0 })),
}))

it("renders the unfiltered home and its canonical metadata without request search parameters", async () => {
  vi.mocked(getCompaniesPageData).mockResolvedValueOnce({
    companies: [
      {
        ...TEST_REPORT_COMPANY,
        jobs: [TEST_REPORT_JOB],
        signalSourceUrls: [],
        detailsLoaded: false,
      },
    ],
    updatedAt: null,
  })

  render(<I18nProvider>{await Home()}</I18nProvider>)

  expect(
    screen.getByText(TEST_REPORT_COMPANY.name, { selector: "summary span" }),
  ).toBeInTheDocument()
  expect(screen.queryByText(TEST_REPORT_JOB.title)).not.toBeInTheDocument()
  expect(screen.queryByText(TEST_REPORT_COMPANY.signalDescriptions[0])).not.toBeInTheDocument()
  expect(getCompaniesPageData).toHaveBeenCalledExactlyOnceWith({
    includeDetails: false,
  })
  await expect(generateMetadata({ params: EN_ROUTE_PARAMS })).resolves.toMatchObject({
    title: EN_MESSAGES.seo.homeTitle,
    alternates: { canonical: "/" },
  })
})

it("describes the site and its publisher as JSON-LD", async () => {
  vi.stubEnv(DATABASE_URL_ENV, "")
  const { container } = render(<I18nProvider>{await Home()}</I18nProvider>)

  const types = [...container.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.textContent ?? "")["@type"],
  )
  expect(types).toStrictEqual(["WebSite", "Organization"])
  vi.unstubAllEnvs()
})

it("renders an empty home without reading companies when no database is configured", async () => {
  vi.mocked(getCompaniesPageData).mockClear()
  vi.stubEnv(DATABASE_URL_ENV, "")

  render(<I18nProvider>{await Home()}</I18nProvider>)

  expect(screen.getByText(EN_MESSAGES.report.emptyCompanies)).toBeInTheDocument()
  expect(getCompaniesPageData).not.toHaveBeenCalled()
  vi.unstubAllEnvs()
})
