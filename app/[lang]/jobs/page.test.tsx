// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { GUIDE_PATH } from "@/lib/seo/constants"
import { JOBS_PAGE_COPY, JOBS_PAGE_LIMIT } from "./constants"
import { I18nProvider } from "@/components/i18n/I18nProvider/I18nProvider"
import { EN_MESSAGES, LOCALE_COOKIE, messagesFor } from "@/lib/i18n/messages"
import { getJobsPageData, searchJobsPageData } from "@/lib/report/get-jobs-page-data"
import { getHubStats } from "@/lib/report/get-hub-stats"
import { companyPath } from "@/lib/companies/company-path"
import { I18N_TEST, EN_ROUTE_PARAMS } from "../i18n-fixtures"
import { TEST_JOB } from "@/lib/db/repositories/test-fixtures"
import {
  JOB_COUNTRY_FILTER_OPTIONS,
  JOB_FOCUS_CLOUD_OPS,
  JOB_FOCUS_DATA_ANNOTATION,
} from "@/lib/jobs/constants"
import { DATABASE_URL_ENV } from "@/lib/db/constants"
import { TEST_REPORT_ERROR_MESSAGE } from "@/lib/report/test-fixtures"
import { resolvePageSection } from "@/test/render-helpers/resolve-page-section"
import JobsPage from "./page"
import * as jobsRoute from "./page"

vi.mock("@/lib/seo/filter-job-count", () => ({
  filterJobCount: vi.fn(async () => 0),
}))
vi.mock("@/lib/report/get-jobs-page-data", () => ({
  getJobsPageData: vi.fn(async () => ({ jobs: [], total: 0 })),
  searchJobsPageData: vi.fn(async () => ({ jobs: [], total: 0 })),
}))

vi.mock("@/lib/report/get-hub-stats", () => ({ getHubStats: vi.fn() }))

vi.mock("@/lib/newsletter/newsletter-enabled/newsletter-enabled", () => ({
  newsletterEnabled: () => true,
}))

const HUB_STATS = {
  total: 12,
  companies: [{ name: "Acme Robotics", slug: "acme-robotics", openJobs: 4 }],
  technologies: ["React"],
  countries: ["latam" as const],
}

const FILTERS = { country: "brazil", seniority: "senior" } as const

afterEach(() => {
  document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0`
})

describe("JobsPage", () => {
  beforeEach(() => {
    vi.mocked(getJobsPageData).mockReset().mockResolvedValue({ jobs: [], total: 0 })
    vi.mocked(getHubStats).mockReset().mockResolvedValue(HUB_STATS)
  })

  it("requests hub stats while the listing is still loading", async () => {
    const listing = Promise.withResolvers<{ jobs: []; total: number }>()
    vi.mocked(getJobsPageData).mockReturnValue(listing.promise)
    const pending = resolvePageSection(
      JobsPage({ searchParams: Promise.resolve({ country: "brazil" }) }),
    )

    await vi.waitFor(() => expect(getHubStats).toHaveBeenCalledOnce())

    listing.resolve({ jobs: [], total: 0 })
    await pending
  })

  it.each([
    ["en", { country: "brazil" }],
    ["pt-BR", { country: "brazil" }],
    ["en", { focus: JOB_FOCUS_CLOUD_OPS }],
    ["pt-BR", { focus: JOB_FOCUS_CLOUD_OPS }],
    ["en", { seniority: "senior" }],
    ["pt-BR", { seniority: "senior" }],
  ] as const)(
    "introduces a single-filter hub with live stats in %s (%j)",
    async (locale, query) => {
      const messages = messagesFor(locale)
      render(
        <I18nProvider locale={locale}>
          {await resolvePageSection(JobsPage({ searchParams: Promise.resolve(query) }))}
        </I18nProvider>,
      )

      const [[key, value]] = Object.entries(query)
      const title = {
        country: () => messages.seo.countryJobsTitle(messages.countries.brazil),
        focus: () => messages.seo.focusJobsTitle(messages.focus[JOB_FOCUS_CLOUD_OPS]),
        seniority: () => messages.seo.seniorityJobsTitle(messages.seniority.senior),
      }[key as "country" | "focus" | "seniority"]()
      const hub = within(screen.getByRole("region", { name: title }))
      expect(getHubStats).toHaveBeenCalledExactlyOnceWith({ [key]: value })
      expect(hub.getByText(messages.hub.totalJobs(HUB_STATS.total))).toBeInTheDocument()
      expect(hub.getByText(messages.hub.curation)).toBeInTheDocument()
      expect(hub.getByRole("link", { name: "Acme Robotics" })).toHaveAttribute(
        "href",
        localizedPath(locale, companyPath("acme-robotics")),
      )
      expect(hub.getByText("React")).toBeInTheDocument()
      expect(hub.getByText(messages.countries.latam)).toBeInTheDocument()
      expect(
        screen.getByRole("region", { name: messages.newsletter.contexts.hub.title }),
      ).toBeInTheDocument()
    },
  )

  it.each([{}, FILTERS, { country: "brazil", page: "2" }, { technology: "React" }])(
    "shows no hub copy outside a single-filter first page (%j)",
    async (query) => {
      render(await resolvePageSection(JobsPage({ searchParams: Promise.resolve(query) })))

      expect(getHubStats).not.toHaveBeenCalled()
      expect(screen.queryByText(EN_MESSAGES.hub.curation)).not.toBeInTheDocument()
      expect(
        screen.queryByRole("region", { name: EN_MESSAGES.newsletter.contexts.hub.title }),
      ).not.toBeInTheDocument()
    },
  )

  it("follows a lane narrowed by focus and country", async () => {
    vi.stubEnv("NEXT_PUBLIC_AREA_URL", "https://area.example")
    const query = { focus: JOB_FOCUS_CLOUD_OPS, country: "brazil" }
    render(await resolvePageSection(JobsPage({ searchParams: Promise.resolve(query) })))

    expect(screen.getByRole("link", { name: EN_MESSAGES.newsletter.emailInArea })).toHaveAttribute(
      "href",
      `https://area.example/newsletter?focus=${JOB_FOCUS_CLOUD_OPS}&country=brazil&locale=en`,
    )
    vi.unstubAllEnvs()
  })

  it("translates the static heading and streaming fallback", () => {
    const page = JobsPage({ searchParams: Promise.resolve({}) })
    render(
      <I18nProvider locale={I18N_TEST.portuguese}>
        {page.props.children[0]}
        {page.props.children[1].props.fallback}
      </I18nProvider>,
    )
    const { jobs, navigation } = messagesFor(I18N_TEST.portuguese)
    expect(screen.getByRole("heading", { name: jobs.title })).toBeInTheDocument()
    expect(screen.getByText(jobs.subtitle)).toBeInTheDocument()
    expect(screen.getByText(jobs.curation)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: navigation.guide })).toHaveAttribute(
      "href",
      localizedPath(I18N_TEST.portuguese, GUIDE_PATH),
    )
    expect(screen.getByText(jobs.loading)).toBeInTheDocument()
  })

  it("translates every filter option and empty state without changing query values", async () => {
    const messages = messagesFor(I18N_TEST.portuguese)
    const page = JobsPage({ searchParams: Promise.resolve(FILTERS) })
    render(
      <I18nProvider locale={I18N_TEST.portuguese}>{await resolvePageSection(page)}</I18nProvider>,
    )

    expect(screen.getByRole("button", { name: messages.jobs.apply })).toBeInTheDocument()
    expect(screen.getByLabelText(messages.jobs.country)).toHaveValue(FILTERS.country)
    expect(screen.getByLabelText(messages.jobs.seniority)).toHaveValue(FILTERS.seniority)
    for (const options of [messages.countries, messages.seniority, messages.remote]) {
      for (const [value, label] of Object.entries(options)) {
        expect(screen.getByRole("option", { name: label })).toHaveValue(value)
      }
    }
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.queryByText(TEST_REPORT_ERROR_MESSAGE)).not.toBeInTheDocument()
    expect(screen.getByText(messages.jobs.empty)).toBeInTheDocument()
    expect(getJobsPageData).toHaveBeenLastCalledWith({
      ...FILTERS,
      technology: undefined,
      remote: undefined,
      focus: undefined,
      minimumScore: undefined,
      limit: JOBS_PAGE_LIMIT,
    })
  })

  it("offers the focus tracks as links and marks the active one", async () => {
    render(
      await resolvePageSection(
        JobsPage({
          searchParams: Promise.resolve({
            focus: JOB_FOCUS_CLOUD_OPS,
            country: FILTERS.country,
          }),
        }),
      ),
    )

    const tracks = screen.getByRole("navigation", {
      name: JOBS_PAGE_COPY.focusLabel,
    })
    expect(within(tracks).getByRole("link", { name: JOBS_PAGE_COPY.focusAll })).toHaveAttribute(
      "href",
      `/jobs?country=${FILTERS.country}`,
    )
    // Switching tracks must keep the filters already applied.
    expect(
      within(tracks).getByRole("link", {
        name: EN_MESSAGES.focus[JOB_FOCUS_CLOUD_OPS],
      }),
    ).toHaveAttribute("href", `/jobs?country=${FILTERS.country}&focus=${JOB_FOCUS_CLOUD_OPS}`)
    expect(
      within(tracks).getByRole("link", {
        name: EN_MESSAGES.focus[JOB_FOCUS_DATA_ANNOTATION],
      }),
    ).toHaveAttribute("href", `/jobs?country=${FILTERS.country}&focus=${JOB_FOCUS_DATA_ANNOTATION}`)
    expect(getJobsPageData).toHaveBeenLastCalledWith(
      expect.objectContaining({ focus: JOB_FOCUS_CLOUD_OPS }),
    )
  })

  it("reads searches past the persistent cache with the page and filters", async () => {
    const q = TEST_JOB.title
    render(
      await resolvePageSection(
        JobsPage({
          searchParams: Promise.resolve({ ...FILTERS, q, page: "2" }),
        }),
      ),
    )

    expect(searchJobsPageData).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ...FILTERS, q, page: 2 }),
    )
    expect(getJobsPageData).not.toHaveBeenCalled()
  })

  it("shows the focus-stack subtitle for SEO visitors", async () => {
    render(await resolvePageSection(JobsPage({ searchParams: Promise.resolve({}) })))

    expect(screen.getByRole("heading", { name: JOBS_PAGE_COPY.title })).toBeInTheDocument()
    expect(screen.getByText(JOBS_PAGE_COPY.subtitle)).toBeInTheDocument()
  })

  it("propagates read errors with normalized filters and recovers on the next request", async () => {
    const country = JOB_COUNTRY_FILTER_OPTIONS[0].slug
    const minimumScore = 90
    const props = {
      searchParams: Promise.resolve({
        technology: ` ${TEST_JOB.technologies[0].toLowerCase()} `,
        seniority: TEST_JOB.seniority.toUpperCase(),
        remote: TEST_JOB.remotePolicy.toUpperCase(),
        country: country.toUpperCase(),
        minimumScore: String(minimumScore),
      }),
    }
    const filters = {
      technology: TEST_JOB.technologies[0],
      seniority: TEST_JOB.seniority,
      remote: undefined,
      country,
      focus: undefined,
      company: undefined,
      minimumScore,
      q: undefined,
      page: undefined,
      limit: JOBS_PAGE_LIMIT,
    }
    vi.mocked(getJobsPageData).mockRejectedValueOnce(new Error(TEST_REPORT_ERROR_MESSAGE))

    await expect(resolvePageSection(JobsPage(props))).rejects.toThrow(TEST_REPORT_ERROR_MESSAGE)
    render(await resolvePageSection(JobsPage(props)))

    expect(screen.getByLabelText(JOBS_PAGE_COPY.technology)).toHaveValue(filters.technology)
    expect(screen.getByLabelText(JOBS_PAGE_COPY.seniority)).toHaveValue(filters.seniority)
    expect(screen.getByLabelText(JOBS_PAGE_COPY.remote)).toHaveValue("")
    expect(screen.getByLabelText(JOBS_PAGE_COPY.country)).toHaveValue(country)
    expect(screen.getByLabelText(JOBS_PAGE_COPY.minimumScore)).toHaveValue(minimumScore)

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByText(JOBS_PAGE_COPY.empty)).toBeInTheDocument()
    expect(vi.mocked(getJobsPageData).mock.calls).toStrictEqual([[filters], [filters]])
  })

  it("gates metadata on the same normalized full reader and preserves substantive filter canonicals", async () => {
    expect(jobsRoute).toHaveProperty("generateMetadata", expect.any(Function))
    const metadata = await jobsRoute.generateMetadata({
      params: EN_ROUTE_PARAMS,
      searchParams: Promise.resolve({
        technology: ` ${TEST_JOB.technologies[0].toLowerCase()} `,
        country: FILTERS.country.toUpperCase(),
        minimumScore: "090",
      }),
    })
    expect(metadata).toMatchObject({
      alternates: {
        canonical: `/jobs?technology=${TEST_JOB.technologies[0]}&country=${FILTERS.country}&minimumScore=90`,
      },
      robots: { index: false, follow: true },
    })
    expect(getJobsPageData).toHaveBeenCalledExactlyOnceWith({
      technology: TEST_JOB.technologies[0],
      country: FILTERS.country,
      seniority: undefined,
      remote: undefined,
      minimumScore: 90,
      limit: JOBS_PAGE_LIMIT,
    })
    const error = new Error(TEST_REPORT_ERROR_MESSAGE)
    vi.mocked(getJobsPageData).mockRejectedValueOnce(error)
    await expect(
      jobsRoute.generateMetadata({
        params: EN_ROUTE_PARAMS,
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toBe(error)
  })

  it("builds job metadata without reading jobs when no database is configured", async () => {
    vi.stubEnv(DATABASE_URL_ENV, "")

    await expect(
      jobsRoute.generateMetadata({
        params: EN_ROUTE_PARAMS,
        searchParams: Promise.resolve({}),
      }),
    ).resolves.toMatchObject({
      alternates: { canonical: "/jobs" },
    })
    expect(getJobsPageData).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })

  it.each([
    {},
    { minimumScore: "000" },
    { country: "" },
    { country: "unknown" },
    { remote: " REMOTE " },
    { technology: ["React", "TypeScript"] },
    { ignored: "tracking" },
  ])("uses the indexable base canonical for ignored/default filters %j", async (params) => {
    expect(jobsRoute).toHaveProperty("generateMetadata", expect.any(Function))
    await expect(
      jobsRoute.generateMetadata({
        params: EN_ROUTE_PARAMS,
        searchParams: Promise.resolve(params),
      }),
    ).resolves.toMatchObject({
      alternates: { canonical: "/jobs" },
      robots: { index: true, follow: true },
    })
    expect(getJobsPageData).toHaveBeenCalledExactlyOnceWith({
      technology: undefined,
      seniority: undefined,
      remote: undefined,
      country: undefined,
      minimumScore: undefined,
      limit: JOBS_PAGE_LIMIT,
    })
  })
})
