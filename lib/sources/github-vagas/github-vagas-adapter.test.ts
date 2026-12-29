import { asFetch, jsonResponse } from "@/test/http"

import issuesPage1 from "./fixtures/issues-page-1.json"
import issuesPage2 from "./fixtures/issues-page-2.json"
import malformed from "./fixtures/issues-malformed.json"
import { FRONTENDBR_SOURCE_NAME } from "./constants"
import { createGithubVagasAdapter } from "./github-vagas-adapter"
import { normalizeGithubVagasIssue } from "./normalize-github-vagas-issue"

const issueByNumber = (number: number) => {
  const issue = issuesPage1.find((candidate) => candidate.number === number)
  if (!issue) {
    throw new Error(`Missing FrontendBR fixture #${number}`)
  }

  return issue
}

const issue8542 = issueByNumber(8542)
const issue8554 = issueByNumber(8554)
const issue8548 = issueByNumber(8548)
const issue8550 = issueByNumber(8550)
const issue8545 = issueByNumber(8545)

describe("normalizeGithubVagasIssue", () => {
  it('splits company from the title on the " na " convention', () => {
    const job = normalizeGithubVagasIssue(issue8542)

    expect(job).toMatchObject({
      source: FRONTENDBR_SOURCE_NAME,
      sourceJobId: "8542",
      company: { name: "Sylision" },
      title: "React Front-End Developer Sênior",
      url: "https://github.com/frontendbr/vagas/issues/8542",
      location: "Remoto",
      remotePolicy: "remote",
      seniority: "senior",
    })
    expect(job?.postedAt).toEqual(new Date("2026-08-27T18:11:02Z"))
  })

  it("splits company on a trailing dash and trims the location bracket", () => {
    const job = normalizeGithubVagasIssue(issue8554)

    expect(job).toMatchObject({
      sourceJobId: "8554",
      company: { name: "Strider" },
      title: "Full-stack Engineer (HealthTech, EHR/EMR, Terraform, React) USD",
      location: "Remoto",
    })
  })

  it("splits company from a trailing parenthesis", () => {
    const job = normalizeGithubVagasIssue(issue8548)

    expect(job).toMatchObject({
      sourceJobId: "8548",
      company: { name: "Jcal Consultoria" },
      title: "Senior Front-end Developer Engineer",
    })
  })

  it("keeps the most senior label when seniority labels conflict", () => {
    // #8550 carries both "Estágio" and "Sênior".
    expect(normalizeGithubVagasIssue(issue8550)?.seniority).toBe("senior")
    // #8548 carries both "Especialista" and "Sênior".
    expect(normalizeGithubVagasIssue(issue8548)?.seniority).toBe("staff")
  })

  it("prefers an explicit title modality when labels conflict", () => {
    // #8548 and #8545 say "Híbrido" in the title but carry both labels.
    expect(normalizeGithubVagasIssue(issue8548)?.remotePolicy).toBe("hybrid")
    expect(normalizeGithubVagasIssue(issue8545)?.remotePolicy).toBe("hybrid")
  })

  it("uses modality labels when the title bracket is only geographic", () => {
    const job = normalizeGithubVagasIssue({
      number: 8700,
      title: "[Brasil] Front-End Developer at Example Inc",
      html_url: "https://github.com/frontendbr/vagas/issues/8700",
      labels: [{ name: "Híbrido" }, { name: "Remoto" }],
    })

    expect(job).toMatchObject({
      company: { name: "Example Inc" },
      title: "Front-End Developer",
      location: "Brasil",
      remotePolicy: "remote",
    })
  })

  it("recognizes an English company separator and remote location", () => {
    const job = normalizeGithubVagasIssue({
      number: 8701,
      title: "[FULLY REMOTE] Senior React Engineer at Jobsity",
      html_url: "https://github.com/frontendbr/vagas/issues/8701",
      labels: [],
    })

    expect(job).toMatchObject({
      company: { name: "Jobsity" },
      title: "Senior React Engineer",
      location: "FULLY REMOTE",
      remotePolicy: "remote",
    })
  })

  it("splits a company suffix after parenthetical compensation", () => {
    const job = normalizeGithubVagasIssue({
      number: 8551,
      title: "[Híbrido/Curitiba] Senior Front-end Developer React (USD) Jcal Consultoria",
      html_url: "https://github.com/frontendbr/vagas/issues/8551",
      labels: [{ name: "Híbrido" }, { name: "Remoto" }],
    })

    expect(job).toMatchObject({
      company: { name: "Jcal Consultoria" },
      title: "Senior Front-end Developer React (USD)",
      remotePolicy: "hybrid",
    })
  })

  it("does not mistake a parenthesized technology for a company", () => {
    expect(
      normalizeGithubVagasIssue({
        number: 8702,
        title: "[Remoto] Front-end Developer (React)",
        html_url: "https://github.com/frontendbr/vagas/issues/8702",
        labels: [{ name: "Remoto" }],
      }),
    ).toBeNull()
  })

  it("accepts a one-word company in trailing parentheses", () => {
    expect(
      normalizeGithubVagasIssue({
        number: 8703,
        title: "[Remoto] Front-end Developer (Nubank)",
        html_url: "https://github.com/frontendbr/vagas/issues/8703",
        labels: [{ name: "Remoto" }],
      }),
    ).toMatchObject({ company: { name: "Nubank" } })
  })

  it("does not infer a technology suffix as a company", () => {
    expect(
      normalizeGithubVagasIssue({
        number: 8704,
        title: "[Remoto] Front-end Developer (React) TypeScript",
        html_url: "https://github.com/frontendbr/vagas/issues/8704",
        labels: [{ name: "Remoto" }],
      }),
    ).toBeNull()
  })

  it('maps "Pleno" to mid seniority', () => {
    expect(normalizeGithubVagasIssue(issue8545)?.seniority).toBe("mid")
  })

  it("carries the issue body as the description", () => {
    expect(normalizeGithubVagasIssue(issue8542)?.description).toContain("TypeScript")
  })

  it("returns null when the title has no company separator", () => {
    expect(normalizeGithubVagasIssue(malformed[1])).toBeNull()
  })

  it("returns null for pull requests and untitled issues", () => {
    expect(normalizeGithubVagasIssue(malformed[2])).toBeNull()
    expect(normalizeGithubVagasIssue(malformed[3])).toBeNull()
  })
})

describe("createGithubVagasAdapter", () => {
  it("requests only open issues and paginates until a short page", async () => {
    const requested: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input))
      requested.push(url.searchParams.get("page") ?? "")
      return jsonResponse(url.searchParams.get("page") === "1" ? issuesPage1 : issuesPage2)
    })

    const adapter = createGithubVagasAdapter({
      perPage: 5,
      fetch: asFetch(fetchMock),
    })

    const { jobs, complete } = await adapter.fetchJobs()

    expect(complete).toBe(true)
    expect(adapter.name).toBe(FRONTENDBR_SOURCE_NAME)
    expect(requested).toEqual(["1", "2"])
    expect(jobs.map((job) => job.sourceJobId)).toEqual([
      "8542",
      "8554",
      "8548",
      "8550",
      "8545",
      "8531",
    ])

    const firstUrl = new URL((fetchMock.mock.calls[0]?.[0] as Request).url)
    expect(firstUrl.searchParams.get("state")).toBe("open")
    expect((fetchMock.mock.calls[0]?.[0] as Request).headers.has("Authorization")).toBe(false)
  })

  it("authenticates GitHub requests when a token is configured", async () => {
    const requests: Request[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requests.push(input as Request)
      return jsonResponse([])
    })
    const adapter = createGithubVagasAdapter({
      fetch: asFetch(fetchMock),
      token: " test-token ",
    })

    await adapter.fetchJobs()

    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer test-token")
  })

  it("skips pull requests and unparseable issues", async () => {
    const adapter = createGithubVagasAdapter({
      fetch: asFetch(async () => jsonResponse(malformed)),
    })

    const { jobs } = await adapter.fetchJobs()

    expect(jobs.map((job) => job.sourceJobId)).toEqual(["8600"])
    expect(jobs[0]?.company.name).toBe("GoodCo")
  })

  it("surfaces HTTP failures", async () => {
    const adapter = createGithubVagasAdapter({
      fetch: asFetch(async () => jsonResponse({ message: "error" }, 500)),
    })

    await expect(adapter.fetchJobs()).rejects.toThrow(/frontendbr request failed/i)
  })

  it("rejects a successful response with an unexpected shape", async () => {
    const adapter = createGithubVagasAdapter({
      fetch: asFetch(async () =>
        jsonResponse({
          message: "unexpected shape",
        }),
      ),
    })

    await expect(adapter.fetchJobs()).rejects.toThrow(
      /frontendbr response has an unexpected shape/i,
    )
  })

  it("fails rather than treating the page cap as exhaustion", async () => {
    const adapter = createGithubVagasAdapter({
      perPage: issuesPage1.length,
      fetch: asFetch(async () => jsonResponse(issuesPage1)),
    })

    await expect(adapter.fetchJobs()).rejects.toThrow(/pagination limit/)
  })
})

describe("other vagas repositories", () => {
  const issue = {
    number: 8542,
    title: "[Remoto] Desenvolvedor React na Acme",
    html_url: "https://github.com/react-brasil/vagas/issues/8542",
  }

  it("fetches the repository of its source and stores jobs under that name", async () => {
    const requests: Request[] = []
    const adapter = createGithubVagasAdapter({
      source: "react-brasil",
      fetch: asFetch(async (input: RequestInfo | URL) => {
        requests.push(input as Request)
        return jsonResponse([issue])
      }),
    })

    const { jobs } = await adapter.fetchJobs()

    expect(adapter.name).toBe("react-brasil")
    expect(new URL(requests[0]!.url).pathname).toBe("/repos/react-brasil/vagas/issues")
    expect(jobs).toMatchObject([{ source: "react-brasil", url: issue.html_url }])
  })

  it("names the repository that failed", async () => {
    const adapter = createGithubVagasAdapter({
      source: "backend-br",
      fetch: asFetch(async () => jsonResponse({ message: "error" }, 500)),
    })

    await expect(adapter.fetchJobs()).rejects.toThrow(/backend-br request failed/)
  })

  it.each([
    ["👴 Senior", { seniority: "senior" }],
    ["👦 Junior", { seniority: "junior" }],
    ["👨 Pleno", { seniority: "mid" }],
    ["🏢 Remoto", { remotePolicy: "remote" }],
    ["🏢 Presencial", { remotePolicy: "onsite" }],
    ["⚖️ Híbrido", { remotePolicy: "hybrid" }],
  ])("reads the emoji label %s", (name, expected) => {
    const job = normalizeGithubVagasIssue({ ...issue, title: "React na Acme", labels: [{ name }] })

    expect(job).toMatchObject(expected)
  })
})
