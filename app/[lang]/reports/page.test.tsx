// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { formatWeekRange } from "@/lib/report/iso-week"
import { TEST_WEEKLY_REPORT } from "@/lib/report/test-fixtures"
import ReportsPage, { generateMetadata } from "./page"

vi.mock("@/lib/report/get-weekly-reports", () => ({ getWeeklyReports: vi.fn() }))
vi.mock("@/lib/report/report-database-configured", () => ({
  reportDatabaseConfigured: () => true,
}))

describe.each(LOCALES)("ReportsPage in %s", (lang) => {
  const params = Promise.resolve({ lang })
  const { reports } = messagesFor(lang)

  it("lists each week with its dates, job count, and link", async () => {
    vi.mocked(getWeeklyReports).mockResolvedValue([TEST_WEEKLY_REPORT])

    render(<I18nProvider locale={lang}>{await ReportsPage({ params })}</I18nProvider>)

    expect(
      screen.getByRole("link", { name: reports.weekTitle(TEST_WEEKLY_REPORT.week) }),
    ).toHaveAttribute("href", localizedPath(lang, `/reports/${TEST_WEEKLY_REPORT.week}`))
    expect(screen.getByRole("listitem")).toHaveTextContent(reports.jobCount(3))
    expect(screen.getByRole("listitem").textContent).toContain(
      formatWeekRange(lang, TEST_WEEKLY_REPORT.start),
    )
  })

  it("says so when no week has jobs", async () => {
    vi.mocked(getWeeklyReports).mockResolvedValue([])

    render(<I18nProvider locale={lang}>{await ReportsPage({ params })}</I18nProvider>)

    expect(screen.getByText(reports.empty)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: messagesFor(lang).report.browseJobs })).toHaveAttribute(
      "href",
      localizedPath(lang, "/jobs"),
    )
  })

  it("names its canonical URL and every language version", async () => {
    await expect(generateMetadata({ params })).resolves.toMatchObject({
      title: reports.title,
      alternates: {
        canonical: localizedPath(lang, "/reports"),
        languages: { en: "/reports", "pt-BR": "/pt-BR/reports" },
      },
      robots: { index: true },
    })
  })
})
