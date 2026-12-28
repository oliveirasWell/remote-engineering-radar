import { TEST_REPORT_JOB } from "@/components/report/test-fixtures"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"
import { LOCALES, messagesFor } from "@/lib/i18n/messages"
import { JOB_MAX_AGE_MS } from "@/lib/jobs/constants"
import { DEFAULT_SITE_ORIGIN } from "../constants"
import { siteOrigin } from "../site-origin/site-origin"
import {
  breadcrumbData,
  companyData,
  jobPostingData,
  reportArticleData,
  reportBreadcrumbData,
} from "./structured-data"

beforeEach(() => vi.stubEnv("SITE_URL", DEFAULT_SITE_ORIGIN))
afterEach(() => vi.unstubAllEnvs())

describe("weekly report data", () => {
  it.each(LOCALES)("describes the week and the way to it in %s", (locale) => {
    const url = new URL(localizedPath(locale, "/reports/2026-W37"), siteOrigin()).href
    const start = new Date("2026-09-07T00:00:00Z")

    expect(reportArticleData({ week: "2026-W37", start }, "overview", locale)).toMatchObject({
      "@type": "Article",
      headline: messagesFor(locale).reports.weekTitle("2026-W37"),
      description: "overview",
      url,
      inLanguage: locale,
      temporalCoverage: "2026-09-07/2026-09-13",
    })
    expect(reportBreadcrumbData({ week: "2026-W37" }, locale).itemListElement.at(-1)).toMatchObject(
      {
        position: 3,
        item: url,
      },
    )
  })
})

describe("jobPostingData", () => {
  it("states only what the listing states", () => {
    expect(
      jobPostingData({
        ...TEST_REPORT_JOB,
        description: "Build <fast> apps.\nR&D team.",
        countries: ["brazil", "united-states"],
      }),
    ).toStrictEqual({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: TEST_REPORT_JOB.title,
      description: "Build &lt;fast&gt; apps.<br>R&amp;D team.",
      datePosted: TEST_REPORT_JOB.postedAt.toISOString(),
      validThrough: new Date(TEST_REPORT_JOB.postedAt.getTime() + JOB_MAX_AGE_MS).toISOString(),
      directApply: false,
      hiringOrganization: {
        "@type": "Organization",
        name: TEST_REPORT_JOB.company.name,
        sameAs: TEST_REPORT_JOB.company.websiteUrl,
      },
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: [
        { "@type": "Country", name: "Brazil" },
        { "@type": "Country", name: "United States" },
      ],
    })
  })

  it("states no salary or employment type, even when the description quotes them", () => {
    const posting = jobPostingData({
      ...TEST_REPORT_JOB,
      description: "Full-time contractor role paying US$8,000 per month.",
    })
    expect(posting).not.toHaveProperty("baseSalary")
    expect(posting).not.toHaveProperty("employmentType")
  })

  it.each([
    ["no publication date", { postedAt: null }],
    ["no description", { description: " " }],
    ["only a search snippet", { source: "jooble" }],
    ["no company", { company: null }],
    ["an on-site role without a street address", { remotePolicy: "onsite" }],
    ["no stated country", { countries: [] }],
    ["a region", { countries: ["latam"] }],
    ["a region beside a country", { countries: ["brazil", "worldwide"] }],
    ["a place that is no known country", { countries: ["denver", "colombia"] }],
  ])("is omitted with %s", (_reason, change) => {
    expect(jobPostingData({ ...TEST_REPORT_JOB, ...change })).toBeNull()
  })
})

describe("companyData", () => {
  const company = { name: "Acme", slug: "acme", websiteUrl: "https://acme.example" }

  it("states the stored company and its website", () => {
    expect(companyData(company, "pt-BR")).toStrictEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: company.name,
      url: `${DEFAULT_SITE_ORIGIN}/pt-BR/companies/acme`,
      sameAs: company.websiteUrl,
    })
  })

  it("omits an unsafe website", () => {
    expect(companyData({ ...company, websiteUrl: "ftp://acme" }, "en")).not.toHaveProperty("sameAs")
  })
})

it("links the localized path from the home page to the job", () => {
  const { id, title } = TEST_REPORT_JOB
  expect(
    breadcrumbData({ id, title }, "pt-BR").itemListElement.map(({ position, item }) => [
      position,
      item,
    ]),
  ).toStrictEqual([
    [1, `${DEFAULT_SITE_ORIGIN}/pt-BR`],
    [2, `${DEFAULT_SITE_ORIGIN}/pt-BR/jobs`],
    [3, `${DEFAULT_SITE_ORIGIN}/pt-BR/jobs/${id}`],
  ])
})
