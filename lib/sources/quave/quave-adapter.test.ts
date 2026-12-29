import { asFetch, jsonResponse } from "@/test/http"

import issues from "./fixtures/issues.json"
import { QUAVE_SOURCE_NAME } from "./constants"
import { createQuaveAdapter } from "./quave-adapter"
import { normalizeQuaveIssue } from "./normalize-quave-issue"

const issueByNumber = (number: number) => {
  const issue = issues.find((candidate) => candidate.number === number)
  if (!issue) {
    throw new Error(`Missing Quave fixture #${number}`)
  }

  return issue
}

describe("normalizeQuaveIssue", () => {
  it("parses the Senior Full-Stack Engineer posting", () => {
    const job = normalizeQuaveIssue(issueByNumber(31))

    expect(job).toMatchObject({
      source: QUAVE_SOURCE_NAME,
      sourceJobId: "31",
      company: { name: "Quave", websiteUrl: "https://quave.dev" },
      title: "Senior Full-Stack Engineer",
      url: "https://github.com/quavedev/join/issues/31",
      location: "Remote",
      remotePolicy: "remote",
      seniority: "senior",
    })
    expect(job?.postedAt).toEqual(new Date("2026-09-15T21:25:55Z"))
  })

  it("maps Tech Lead to staff seniority", () => {
    const job = normalizeQuaveIssue(issueByNumber(30))

    expect(job).toMatchObject({
      sourceJobId: "30",
      company: { name: "Quave" },
      title: "Tech Lead",
      seniority: "staff",
    })
  })

  it("maps Dev Expert to staff seniority", () => {
    const job = normalizeQuaveIssue(issueByNumber(32))

    expect(job).toMatchObject({
      sourceJobId: "32",
      title: "Dev Expert",
      seniority: "staff",
    })
  })

  it("carries the issue body as the description", () => {
    expect(normalizeQuaveIssue(issueByNumber(31))?.description).toContain(
      "Node.js/TypeScript/React",
    )
  })

  it("returns null when the title does not mention Quave", () => {
    expect(
      normalizeQuaveIssue({
        number: 99,
        title: "Senior Engineer at OtherCo - Fully Remote",
        html_url: "https://github.com/quavedev/join/issues/99",
      }),
    ).toBeNull()
  })

  it("returns null for pull requests and untitled issues", () => {
    expect(
      normalizeQuaveIssue({
        number: 100,
        title: "Dev Expert at Quave - Fully Remote",
        html_url: "https://github.com/quavedev/join/issues/100",
        pull_request: {
          url: "https://api.github.com/repos/quavedev/join/pulls/100",
        },
      }),
    ).toBeNull()
    expect(
      normalizeQuaveIssue({
        number: 101,
        html_url: "https://github.com/quavedev/join/issues/101",
      }),
    ).toBeNull()
  })
})

describe("createQuaveAdapter", () => {
  it("fetches the quavedev/join issues", async () => {
    const requests: Request[] = []
    const adapter = createQuaveAdapter({
      fetch: asFetch(async (input: RequestInfo | URL) => {
        requests.push(input as Request)
        return jsonResponse(issues)
      }),
    })

    const { jobs } = await adapter.fetchJobs()

    expect(adapter.name).toBe(QUAVE_SOURCE_NAME)
    expect(new URL(requests[0]!.url).pathname).toBe("/repos/quavedev/join/issues")
    expect(jobs.map((job) => job.sourceJobId)).toEqual(["32", "31", "30"])
  })
})
