// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { isValidElement, type ReactElement, type ReactNode } from "react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { getWeeklyReports } from "@/lib/report/get-weekly-reports"
import { TEST_WEEKLY_REPORT } from "@/lib/report/test-fixtures"
import WeeklyReportPage, { generateMetadata } from "./page"

vi.mock("@/lib/report/get-weekly-reports", () => ({ getWeeklyReports: vi.fn() }))
vi.mock("@/lib/report/report-database-configured", () => ({
  reportDatabaseConfigured: () => true,
}))

vi.mock("@/lib/newsletter/newsletter-enabled/newsletter-enabled", () => ({
  newsletterEnabled: () => true,
}))

const { week } = TEST_WEEKLY_REPORT
const PATH = `/reports/${week}`

/** The page wraps its async body in Suspense; resolve that body to render it. */
const renderPage = async (lang: string, slug: string) => {
  const boundary = WeeklyReportPage({
    params: Promise.resolve({ lang, week: slug }),
  }) as ReactElement<{ children: ReactElement }>
  const body = boundary.props.children as ReactElement<object>
  const resolved = await (body.type as (props: object) => Promise<ReactNode>)(body.props)
  if (!isValidElement(resolved)) {
    throw new Error("no page")
  }
  return render(<I18nProvider locale={lang as "en"}>{resolved}</I18nProvider>)
}

describe.each(LOCALES)("WeeklyReportPage in %s", (lang) => {
  const params = Promise.resolve({ lang, week })
  const { reports, countries, focus, seniority, newsletter } = messagesFor(lang)

  beforeEach(() => {
    vi.mocked(getWeeklyReports).mockResolvedValue([TEST_WEEKLY_REPORT])
  })

  it("reports the week's numbers and links to companies and hubs", async () => {
    const { container } = await renderPage(lang, week)

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(reports.weekTitle(week))
    expect(screen.getByText(reports.jobCount(3))).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      localizedPath(lang, "/companies/acme"),
    )
    expect(screen.getByRole("link", { name: countries.brazil })).toHaveAttribute(
      "href",
      localizedPath(lang, "/jobs?country=brazil"),
    )
    expect(screen.getByRole("link", { name: focus.ai })).toHaveAttribute(
      "href",
      localizedPath(lang, "/jobs?focus=ai"),
    )
    expect(screen.getByRole("link", { name: seniority.senior })).toHaveAttribute(
      "href",
      localizedPath(lang, "/jobs?seniority=senior"),
    )
    expect(
      screen.getByRole("region", { name: newsletter.contexts.report.title }),
    ).toBeInTheDocument()
    expect(screen.getByText("React")).toBeInTheDocument()
    expect(container.innerHTML).toContain('"@type":"Article"')
    expect(container.innerHTML).toContain('"@type":"BreadcrumbList"')
  })

  it("names its canonical URL and every language version", async () => {
    await expect(generateMetadata({ params })).resolves.toMatchObject({
      title: reports.weekTitle(week),
      alternates: {
        canonical: localizedPath(lang, PATH),
        languages: { en: PATH, "pt-BR": `/pt-BR${PATH}` },
      },
      robots: { index: true },
    })
  })

  it.each(["2026-W01", "2026-37", "latest"])("is a 404 for %s", async (slug) => {
    const notFound = { digest: expect.stringContaining("404") }

    await expect(renderPage(lang, slug)).rejects.toMatchObject(notFound)
    await expect(
      generateMetadata({ params: Promise.resolve({ lang, week: slug }) }),
    ).rejects.toMatchObject(notFound)
  })
})
