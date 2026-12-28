// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { messagesFor } from "@/lib/i18n/messages"
import { TEST_REPORT_JOB } from "../test-fixtures"
import { NewestJobs } from "./NewestJobs"

const PT = messagesFor("pt-BR")
const TOTAL = 12

const renderNewest = (props: Partial<Parameters<typeof NewestJobs>[0]> = {}) =>
  render(
    <I18nProvider locale="pt-BR">
      <NewestJobs jobs={[TEST_REPORT_JOB]} total={TOTAL} {...props} />
    </I18nProvider>,
  )

const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href")

it("lists each job with its company and UTC posting date", () => {
  renderNewest()

  expect(screen.getByRole("heading", { name: PT.home.newestJobs })).toBeInTheDocument()
  expect(hrefOf(TEST_REPORT_JOB.title)).toBe(`/pt-BR/jobs/${TEST_REPORT_JOB.id}`)
  expect(screen.getByRole("listitem")).toHaveTextContent(
    `${TEST_REPORT_JOB.companyName} · 26 de ago. de 2026`,
  )
})

it("omits the date of an undated job", () => {
  renderNewest({ jobs: [{ ...TEST_REPORT_JOB, postedAt: null }] })

  expect(screen.getByRole("listitem").querySelector("time")).toBeNull()
})

it("links to every job under the same country and focus", () => {
  renderNewest({ country: "brazil", focus: "ai" })

  expect(hrefOf(PT.home.seeAllJobs(TOTAL))).toBe("/pt-BR/jobs?country=brazil&focus=ai")
})

it("links the unfiltered list to /jobs and to the open-to country hubs", () => {
  renderNewest()

  expect(hrefOf(PT.home.seeAllJobs(TOTAL))).toBe("/pt-BR/jobs")
  expect(hrefOf(PT.home.openTo(PT.countries.brazil))).toBe("/pt-BR/jobs?country=brazil")
  expect(hrefOf(PT.home.openTo(PT.countries.latam))).toBe("/pt-BR/jobs?country=latam")
  expect(hrefOf(PT.home.openTo(PT.countries.worldwide))).toBe("/pt-BR/jobs?country=worldwide")
})

it("drops the list but keeps the hub links when nothing matches", () => {
  renderNewest({ jobs: [], total: 0 })

  expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  expect(hrefOf(PT.home.openTo(PT.countries.brazil))).toBe("/pt-BR/jobs?country=brazil")
})

it("offers no see-all link when every match is already listed", () => {
  renderNewest({ total: 1 })

  expect(screen.queryByRole("link", { name: PT.home.seeAllJobs(1) })).not.toBeInTheDocument()
})
