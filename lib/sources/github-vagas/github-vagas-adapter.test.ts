import { asFetch, jsonResponse } from "@/test/http"

import issuesPage1 from "./fixtures/issues-page-1.json"
import malformed from "./fixtures/issues-malformed.json"
import { FRONTENDBR_SOURCE_NAME } from "./constants"
import { createGithubVagasAdapter } from "./github-vagas-adapter"
import { normalizeGithubVagasIssue } from "./normalize-github-vagas-issue"
import type { GithubIssue } from "../github-issues/types"

const normalize = (issue: GithubIssue) => normalizeGithubVagasIssue(issue, FRONTENDBR_SOURCE_NAME)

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
    const job = normalize(issue8542)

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
    const job = normalize(issue8554)

    expect(job).toMatchObject({
      sourceJobId: "8554",
      company: { name: "Strider" },
      title: "Full-stack Engineer (HealthTech, EHR/EMR, Terraform, React) USD",
      location: "Remoto",
    })
  })

  it("splits company from a trailing parenthesis", () => {
    const job = normalize(issue8548)

    expect(job).toMatchObject({
      sourceJobId: "8548",
      company: { name: "Jcal Consultoria" },
      title: "Senior Front-end Developer Engineer",
    })
  })

  it("keeps the most senior label when seniority labels conflict", () => {
    expect(normalize(issue8550)?.seniority).toBe("senior")
    expect(normalize(issue8548)?.seniority).toBe("staff")
  })

  it("prefers an explicit title modality when labels conflict", () => {
    expect(normalize(issue8548)?.remotePolicy).toBe("hybrid")
    expect(normalize(issue8545)?.remotePolicy).toBe("hybrid")
  })

  it("uses modality labels when the title bracket is only geographic", () => {
    const job = normalize({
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
    const job = normalize({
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
    const job = normalize({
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
      normalize({
        number: 8702,
        title: "[Remoto] Front-end Developer (React)",
        html_url: "https://github.com/frontendbr/vagas/issues/8702",
        labels: [{ name: "Remoto" }],
      }),
    ).toBeNull()
  })

  it("accepts a one-word company in trailing parentheses", () => {
    expect(
      normalize({
        number: 8703,
        title: "[Remoto] Front-end Developer (Nubank)",
        html_url: "https://github.com/frontendbr/vagas/issues/8703",
        labels: [{ name: "Remoto" }],
      }),
    ).toMatchObject({ company: { name: "Nubank" } })
  })

  it("does not infer a technology suffix as a company", () => {
    expect(
      normalize({
        number: 8704,
        title: "[Remoto] Front-end Developer (React) TypeScript",
        html_url: "https://github.com/frontendbr/vagas/issues/8704",
        labels: [{ name: "Remoto" }],
      }),
    ).toBeNull()
  })

  it('maps "Pleno" to mid seniority', () => {
    expect(normalize(issue8545)?.seniority).toBe("mid")
  })

  it("carries the issue body as the description", () => {
    expect(normalize(issue8542)?.description).toContain("TypeScript")
  })

  it("returns null when the title has no company separator", () => {
    expect(normalize(malformed[1])).toBeNull()
  })

  it("returns null for pull requests and untitled issues", () => {
    expect(normalize(malformed[2])).toBeNull()
    expect(normalize(malformed[3])).toBeNull()
  })
})

describe("createGithubVagasAdapter", () => {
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

  it("skips pull requests and unparseable issues", async () => {
    const adapter = createGithubVagasAdapter({
      source: FRONTENDBR_SOURCE_NAME,
      fetch: asFetch(async () => jsonResponse(malformed)),
    })

    const { jobs } = await adapter.fetchJobs()

    expect(jobs.map((job) => job.sourceJobId)).toEqual(["8600"])
    expect(jobs[0]?.company.name).toBe("GoodCo")
  })

  it.each([
    ["👴 Senior", { seniority: "senior" }],
    ["👦 Junior", { seniority: "junior" }],
    ["👨 Pleno", { seniority: "mid" }],
    ["🏢 Remoto", { remotePolicy: "remote" }],
    ["🏢 Presencial", { remotePolicy: "onsite" }],
    ["⚖️ Híbrido", { remotePolicy: "hybrid" }],
  ])("reads the emoji label %s", (name, expected) => {
    const job = normalize({ ...issue, title: "React na Acme", labels: [{ name }] })

    expect(job).toMatchObject(expected)
  })
})
