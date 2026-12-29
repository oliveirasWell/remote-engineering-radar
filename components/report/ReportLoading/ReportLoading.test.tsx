// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { EN_MESSAGES } from "@/lib/i18n/messages"
import { ReportLoading } from "./ReportLoading"

afterEach(cleanup)

describe("ReportLoading", () => {
  it("announces that the report is loading", () => {
    render(<ReportLoading report="jobs" />)

    expect(screen.getByRole("status")).toHaveTextContent(EN_MESSAGES.jobs.loading)
  })
})
