// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { JobCard } from "./JobCard"
import { JOB_CLICK_PATH } from "@/lib/jobs/constants"
import { HIDDEN_JOBS_STORAGE_KEY, JOB_CARD_COPY } from "../constants"
import { TEST_REPORT_JOB } from "../test-fixtures"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { LOCALE_COOKIE, messagesFor } from "@/lib/i18n/messages"
import { formatRelativeTime } from "@/lib/report/format"

const job = TEST_REPORT_JOB
const UNKNOWN_REMOTE_POLICY = "Remote within selected time zones"
const COMPANY_NAME_FALLBACK = {
  en: "Unknown company",
  "pt-BR": "Empresa desconhecida",
}

afterEach(() => {
  document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0`
})

describe("JobCard", () => {
  it("renders a stable posting date in prerendered HTML before calculating relative time in the browser", () => {
    const html = renderToString(
      <I18nProvider>
        <JobCard job={job} />
      </I18nProvider>,
    )

    expect(html).toContain(job.postedAt.toISOString().slice(0, 10))
  })

  it.each([
    ["remote", true],
    ["onsite", false],
  ])("links the company page only for a %s job", (remotePolicy, linked) => {
    render(
      <I18nProvider>
        <JobCard job={{ ...job, remotePolicy }} />
      </I18nProvider>,
    )

    const link = screen.queryByRole("link", { name: job.companyName })
    expect(link?.getAttribute("href")).toBe(linked ? `/companies/${job.company.slug}` : undefined)
  })

  it("translates actions, confirmation, and relative time without translating job data", async () => {
    const locale = "pt-BR"
    const { jobCard, remote } = messagesFor(locale)
    vi.spyOn(window, "confirm").mockReturnValue(false)
    render(
      <I18nProvider locale={locale}>
        <JobCard job={job} />
      </I18nProvider>,
    )
    expect(screen.getByRole("link", { name: jobCard.viewOriginal })).toHaveAttribute(
      "href",
      job.url,
    )
    const time = await screen.findByText(formatRelativeTime(job.postedAt, new Date(), locale), {
      selector: "time",
    })
    expect(time.parentElement).toHaveTextContent(
      `${jobCard.postedLabel}: ${formatRelativeTime(job.postedAt, new Date(), locale)}`,
    )
    expect(screen.getByText(job.title)).toBeInTheDocument()
    expect(screen.getByText(job.companyName)).toBeInTheDocument()
    expect(screen.getByText([remote.remote, job.location].join(" · "))).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: jobCard.hideAction }))
    expect(window.confirm).toHaveBeenCalledWith(jobCard.hideConfirmation)
    expect(screen.getByText(job.title)).toBeInTheDocument()
  })

  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it.each(Object.entries(messagesFor("pt-BR").remote))(
    "translates the recognized remote policy %s without changing location",
    (policy, label) => {
      render(
        <I18nProvider locale="pt-BR">
          <JobCard job={{ ...job, remotePolicy: policy }} />
        </I18nProvider>,
      )
      expect(screen.getByText([label, job.location].join(" · "))).toBeInTheDocument()
    },
  )

  it.each([UNKNOWN_REMOTE_POLICY, null])(
    "preserves unknown remote policy %s and the original location",
    (policy) => {
      render(
        <I18nProvider locale="pt-BR">
          <JobCard job={{ ...job, remotePolicy: policy }} />
        </I18nProvider>,
      )
      expect(
        screen.getByText([policy, job.location].filter(Boolean).join(" · ")),
      ).toBeInTheDocument()
    },
  )

  it.each(["en", "pt-BR"] as const)("renders the missing-company fallback in %s", (locale) => {
    render(
      <I18nProvider locale={locale}>
        <JobCard job={{ ...job, companyName: null }} />
      </I18nProvider>,
    )
    expect(screen.getByText(COMPANY_NAME_FALLBACK[locale])).toBeInTheDocument()
  })

  it("preserves an actual company named like the English fallback", () => {
    render(
      <I18nProvider locale="pt-BR">
        <JobCard job={{ ...job, companyName: COMPANY_NAME_FALLBACK.en }} />
      </I18nProvider>,
    )
    expect(screen.getByText(COMPANY_NAME_FALLBACK.en)).toBeInTheDocument()
    expect(screen.queryByText(COMPANY_NAME_FALLBACK["pt-BR"])).not.toBeInTheDocument()
  })

  it("renders the original job link without exposing the score", () => {
    render(<JobCard job={job} />)

    expect(screen.getByRole("heading", { name: job.title })).toBeInTheDocument()
    expect(screen.getByText(job.companyName)).toBeInTheDocument()
    expect(
      screen.queryByText((content) => content.includes(String(job.score))),
    ).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: JOB_CARD_COPY.viewOriginal })).toHaveAttribute(
      "href",
      job.url,
    )
  })

  it("does not render an unsafe original job link", () => {
    render(<JobCard job={{ ...job, url: "javascript:alert(1)" }} />)

    expect(screen.queryByRole("link", { name: JOB_CARD_COPY.viewOriginal })).not.toBeInTheDocument()
  })

  it("hides a job after confirmation and persists the choice", () => {
    vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<JobCard job={job} />)

    fireEvent.click(screen.getByRole("button", { name: JOB_CARD_COPY.hideAction }))

    expect(window.confirm).toHaveBeenCalledWith(JOB_CARD_COPY.hideConfirmation)
    expect(screen.queryByRole("heading", { name: job.title })).not.toBeInTheDocument()
    expect(localStorage.getItem(HIDDEN_JOBS_STORAGE_KEY)).toBe(JSON.stringify([job.id]))
  })

  it("keeps a job visible when hiding is cancelled", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<JobCard job={job} />)

    fireEvent.click(screen.getByRole("button", { name: JOB_CARD_COPY.hideAction }))

    expect(screen.getByRole("heading", { name: job.title })).toBeInTheDocument()
    expect(localStorage.getItem(HIDDEN_JOBS_STORAGE_KEY)).toBeNull()
  })

  it("shows how many people already opened the listing and updates that count on click", async () => {
    const startingClicks = 3
    const recordedClicks = 4
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ clickCount: recordedClicks })),
    )
    render(<JobCard job={{ ...job, clickCount: startingClicks }} />)

    expect(screen.getByRole("article").lastElementChild).toHaveTextContent(
      JOB_CARD_COPY.clickedCount(startingClicks),
    )

    fireEvent.click(screen.getByRole("link", { name: JOB_CARD_COPY.viewOriginal }))

    expect(fetch).toHaveBeenCalledWith(
      JOB_CLICK_PATH,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ jobId: job.id }),
        keepalive: true,
      }),
    )
    expect(await screen.findByText(JOB_CARD_COPY.clickedCount(recordedClicks))).toBeInTheDocument()
    expect(screen.getByRole("article").lastElementChild).toHaveTextContent(
      JOB_CARD_COPY.clickedCount(recordedClicks),
    )
  })

  it("hides the click count until someone opens the original listing", () => {
    render(<JobCard job={{ ...job, clickCount: 0 }} />)

    expect(screen.queryByText(JOB_CARD_COPY.clickedCount(0))).not.toBeInTheDocument()
    expect(screen.queryByText(JOB_CARD_COPY.clickedCount(1))).not.toBeInTheDocument()
  })

  it("does not render a previously hidden job", () => {
    localStorage.setItem(HIDDEN_JOBS_STORAGE_KEY, JSON.stringify([job.id]))

    render(<JobCard job={job} />)

    expect(screen.queryByRole("heading", { name: job.title })).not.toBeInTheDocument()
  })
})
