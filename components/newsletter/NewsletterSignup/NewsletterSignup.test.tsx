// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { LOCALES, messagesFor, type Locale } from "@/lib/i18n/messages"
import { JOB_FOCUS_FILTER_OPTIONS } from "@/lib/jobs/constants"
import { NewsletterSignup } from "./NewsletterSignup"

const EMAIL = "person@example.com"
const [DEFAULT_FOCUS, OTHER_FOCUS] = JOB_FOCUS_FILTER_OPTIONS

const renderSignup = (locale: Locale, props: Parameters<typeof NewsletterSignup>[0]) =>
  render(
    <I18nProvider locale={locale}>
      <NewsletterSignup {...props} />
    </I18nProvider>,
  )

const submit = (locale: Locale) => {
  const { newsletter } = messagesFor(locale)
  fireEvent.change(screen.getByRole("textbox", { name: newsletter.email }), {
    target: { value: EMAIL },
  })
  fireEvent.click(screen.getByRole("button", { name: newsletter.submit }))
}

const stubSubscribe = (status: number) => {
  const send = vi.fn(async () => new Response(null, { status }))
  vi.stubGlobal("fetch", send)
  return send
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_AREA_URL", "")
})

describe.each(LOCALES)("NewsletterSignup in %s", (locale) => {
  const { newsletter, jobs, countries, focus } = messagesFor(locale)

  it.each(["company", "hub", "report"] as const)("introduces the %s context", (context) => {
    renderSignup(locale, { enabled: true, context })

    const { title, description } = newsletter.contexts[context]
    expect(screen.getByRole("region", { name: title })).toHaveTextContent(description)
  })

  it("subscribes to the focus the reader picks", async () => {
    const send = stubSubscribe(202)
    renderSignup(locale, { enabled: true, context: "report" })
    const picker = screen.getByRole("combobox", { name: jobs.focusLabel })
    expect(picker).toHaveValue(DEFAULT_FOCUS.slug)

    fireEvent.change(picker, { target: { value: OTHER_FOCUS.slug } })
    submit(locale)

    await screen.findByText(newsletter.sent)
    expect(send).toHaveBeenCalledWith(
      "/api/newsletter/subscribe",
      expect.objectContaining({
        body: JSON.stringify({ email: EMAIL, focus: OTHER_FOCUS.slug, country: null, locale }),
      }),
    )
  })

  it("keeps a known lane and names its country", async () => {
    const send = stubSubscribe(202)
    renderSignup(locale, {
      enabled: true,
      context: "hub",
      focus: OTHER_FOCUS.slug,
      country: "brazil",
    })

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    const lane = `${focus[OTHER_FOCUS.slug]} · ${countries.brazil}`
    expect(screen.getByText(newsletter.laneScope(lane))).toBeInTheDocument()
    submit(locale)

    await screen.findByText(newsletter.sent)
    expect(send).toHaveBeenCalledWith(
      "/api/newsletter/subscribe",
      expect.objectContaining({
        body: JSON.stringify({ email: EMAIL, focus: OTHER_FOCUS.slug, country: "brazil", locale }),
      }),
    )
  })

  it.each([
    ["a rejected request", () => stubSubscribe(400)],
    ["a network failure", () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error()))],
  ])("reports %s and keeps the address", async (_case, stub) => {
    stub()
    renderSignup(locale, { enabled: true, context: "company" })

    submit(locale)

    await screen.findByText(newsletter.error)
    expect(screen.getByRole("textbox", { name: newsletter.email })).toHaveValue(EMAIL)
  })

  it("links to the members area instead when it is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_AREA_URL", "https://area.example")
    renderSignup(locale, { enabled: true, context: "company" })

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: newsletter.emailInArea })).toHaveAttribute(
      "href",
      `https://area.example/newsletter?locale=${locale}`,
    )
  })

  it("names the lane beside a bare members area link", () => {
    vi.stubEnv("NEXT_PUBLIC_AREA_URL", "https://area.example")
    renderSignup(locale, { enabled: false, focus: OTHER_FOCUS.slug })

    expect(screen.getByText(newsletter.laneScope(focus[OTHER_FOCUS.slug]))).toBeInTheDocument()
    expect(screen.getByRole("link", { name: newsletter.emailInArea })).toHaveAttribute(
      "href",
      `https://area.example/newsletter?focus=${OTHER_FOCUS.slug}&locale=${locale}`,
    )
  })

  it("renders nothing when signup is not available", () => {
    const { container } = renderSignup(locale, { enabled: false, context: "company" })

    expect(container).toBeEmptyDOMElement()
  })
})
