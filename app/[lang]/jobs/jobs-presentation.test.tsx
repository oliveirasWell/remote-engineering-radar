// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { TEST_REPORT_JOB } from "@/components/report/test-fixtures"
import { PT_BR_MESSAGES } from "@/lib/i18n/messages"
import { JOB_FOCUS_CLOUD_OPS } from "@/lib/jobs/constants"
import type { JobFilters } from "@/lib/report/get-jobs-page-data"
import { I18N_TEST } from "../i18n-fixtures"
import { JOB_SEARCH_MAX_LENGTH, JOBS_MAX_PAGE, JOBS_PAGE_COPY, JOBS_PAGE_LIMIT } from "./constants"
import { JobsReport } from "./jobs-presentation"

const TOTAL = 1234
const LAST_PAGE = 13
const QUERY = "staff react"
const SEARCH: JobFilters = {
  q: QUERY,
  country: "brazil",
  company: "acme-robotics",
  page: 2,
}
const SEARCH_PARAMS = "country=brazil&company=acme-robotics&q=staff+react"

const report = (filters: JobFilters, total = TOTAL) => (
  <JobsReport
    data={{ jobs: total === 0 ? [] : [TEST_REPORT_JOB], total }}
    filters={{ ...filters, limit: JOBS_PAGE_LIMIT }}
  />
)
const link = (name: string) => screen.getByRole("link", { name })
const queryLink = (name: string) => screen.queryByRole("link", { name })

describe("JobsReport", () => {
  it("offers a labelled search that keeps its value and resets the page on submit", () => {
    render(report(SEARCH))

    const search = screen.getByRole("searchbox", {
      name: JOBS_PAGE_COPY.search,
    })
    expect(search).toHaveValue(QUERY)
    expect(search).toHaveAttribute("maxlength", String(JOB_SEARCH_MAX_LENGTH))
    const form = search.closest("form")!
    expect(form).toHaveAttribute("method", "get")
    const submitted = Object.fromEntries(new FormData(form))
    expect(submitted).toMatchObject({
      q: QUERY,
      country: SEARCH.country,
      company: SEARCH.company,
    })
    expect(submitted).not.toHaveProperty("page")
  })

  it("counts the results and links both neighbours with every filter", () => {
    render(report(SEARCH))

    expect(screen.getByText(JOBS_PAGE_COPY.resultCount(TOTAL, 2, LAST_PAGE))).toBeInTheDocument()
    expect(link(JOBS_PAGE_COPY.previousPage)).toHaveAttribute("href", `/jobs?${SEARCH_PARAMS}`)
    expect(link(JOBS_PAGE_COPY.nextPage)).toHaveAttribute("href", `/jobs?${SEARCH_PARAMS}&page=3`)
  })

  it("localizes the count and the pagination links", () => {
    render(<I18nProvider locale={I18N_TEST.portuguese}>{report({})}</I18nProvider>)

    const { jobs } = PT_BR_MESSAGES
    expect(screen.getByText(jobs.resultCount(TOTAL, 1, LAST_PAGE))).toBeInTheDocument()
    expect(link(jobs.nextPage)).toHaveAttribute("href", "/pt-BR/jobs?page=2")
  })

  it("stops at the first page, the last page, and the page cap", () => {
    const { rerender } = render(report({}))
    const previous = () => queryLink(JOBS_PAGE_COPY.previousPage)
    const next = () => queryLink(JOBS_PAGE_COPY.nextPage)
    expect(previous()).not.toBeInTheDocument()
    expect(next()).toBeInTheDocument()

    rerender(report({ page: LAST_PAGE }))
    expect(previous()).toBeInTheDocument()
    expect(next()).not.toBeInTheDocument()

    rerender(report({ page: JOBS_MAX_PAGE }, JOBS_PAGE_LIMIT * JOBS_MAX_PAGE * 2))
    expect(next()).not.toBeInTheDocument()

    rerender(report({}, 1))
    expect(
      screen.queryByRole("navigation", {
        name: JOBS_PAGE_COPY.paginationLabel,
      }),
    ).not.toBeInTheDocument()
  })

  it("keeps the search but drops the page when a focus chip is followed", () => {
    render(report(SEARCH))

    const chips = screen.getByRole("navigation", {
      name: JOBS_PAGE_COPY.focusLabel,
    })
    for (const chip of within(chips).getAllByRole("link")) {
      const params = new URL(chip.getAttribute("href")!, document.baseURI).searchParams
      expect(params.get("q")).toBe(QUERY)
      expect(params.has("page")).toBe(false)
    }
  })

  it("marks the selected focus chip and heads the results", () => {
    const { rerender } = render(report({}))
    expect(link(JOBS_PAGE_COPY.focusAll)).toHaveAttribute("aria-current", "true")
    expect(
      screen.getByRole("heading", { level: 2, name: JOBS_PAGE_COPY.resultsHeading }),
    ).toBeInTheDocument()

    rerender(report({ focus: JOB_FOCUS_CLOUD_OPS }))
    expect(link(JOBS_PAGE_COPY.focusAll)).not.toHaveAttribute("aria-current")
  })

  it("marks links nofollow only when their view can never be indexed", () => {
    const { rerender } = render(report({ focus: JOB_FOCUS_CLOUD_OPS }))
    for (const name of [JOBS_PAGE_COPY.nextPage, JOBS_PAGE_COPY.focusAll]) {
      expect(link(name)).not.toHaveAttribute("rel")
    }

    rerender(report(SEARCH))
    for (const name of [JOBS_PAGE_COPY.nextPage, JOBS_PAGE_COPY.focusAll]) {
      expect(link(name)).toHaveAttribute("rel", "nofollow")
    }
  })

  it.each([LAST_PAGE + 1, JOBS_MAX_PAGE + 1])(
    "sends page %i, past the last one, back to page 1 of the same search",
    (page) => {
      render(report({ ...SEARCH, page }))

      expect(screen.getByText(JOBS_PAGE_COPY.emptyPage)).toBeInTheDocument()
      expect(link(JOBS_PAGE_COPY.firstPage)).toHaveAttribute("href", `/jobs?${SEARCH_PARAMS}`)
      expect(screen.queryByRole("article")).not.toBeInTheDocument()
    },
  )

  it("offers to clear the filters when nothing matches and resets the form", () => {
    const { rerender } = render(report(SEARCH, 0))

    expect(screen.getByText(JOBS_PAGE_COPY.empty)).toBeInTheDocument()
    expect(link(JOBS_PAGE_COPY.clearFilters)).toHaveAttribute("href", "/jobs")

    // Client navigation reuses the mounted form, so its fields must follow.
    rerender(report({}))
    expect(screen.getByLabelText(JOBS_PAGE_COPY.search)).toHaveValue("")
    expect(screen.getByLabelText(JOBS_PAGE_COPY.country)).toHaveValue("")
  })
})
