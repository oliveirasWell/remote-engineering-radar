import { asFetch, jsonResponse } from "@/test/http"

import { createGithubIssuesAdapter, type GithubIssuesAdapterOptions } from "./github-issues-adapter"

const createAdapter = (options: GithubIssuesAdapterOptions) =>
  createGithubIssuesAdapter({
    name: "board",
    repository: "owner/board",
    normalize: (issue) => ({
      source: "board",
      sourceJobId: String(issue.number),
      company: { name: "Acme" },
      title: "Engineer",
      url: "https://github.com/owner/board/issues/1",
      technologies: [],
    }),
    ...options,
  })

const respondWith = (body: unknown, status?: number) =>
  asFetch(async () => jsonResponse(body, status))

describe("createGithubIssuesAdapter", () => {
  it("requests only open issues and paginates until a short page", async () => {
    const requests: Request[] = []
    const adapter = createAdapter({
      perPage: 2,
      fetch: asFetch(async (input: RequestInfo | URL) => {
        requests.push(input as Request)
        return jsonResponse(
          requests.length === 1 ? [{ number: 1 }, { number: 2 }] : [{ number: 3 }],
        )
      }),
    })

    const { jobs, complete } = await adapter.fetchJobs()
    const urls = requests.map((request) => new URL(request.url))

    expect(complete).toBe(true)
    expect(jobs.map((job) => job.sourceJobId)).toEqual(["1", "2", "3"])
    expect(urls.map((url) => url.searchParams.get("page"))).toEqual(["1", "2"])
    expect(urls[0]?.pathname).toBe("/repos/owner/board/issues")
    expect(urls[0]?.searchParams.get("state")).toBe("open")
    expect(requests[0]?.headers.has("Authorization")).toBe(false)
  })

  it("authenticates GitHub requests when a token is configured", async () => {
    const requests: Request[] = []
    const adapter = createAdapter({
      token: " test-token ",
      fetch: asFetch(async (input: RequestInfo | URL) => {
        requests.push(input as Request)
        return jsonResponse([])
      }),
    })

    await adapter.fetchJobs()

    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer test-token")
  })

  it("surfaces HTTP failures", async () => {
    const adapter = createAdapter({ fetch: respondWith({ message: "error" }, 500) })

    await expect(adapter.fetchJobs()).rejects.toThrow(/board request failed/)
  })

  it("rejects a successful response with an unexpected shape", async () => {
    const adapter = createAdapter({ fetch: respondWith({ message: "unexpected shape" }) })

    await expect(adapter.fetchJobs()).rejects.toThrow(/board response has an unexpected shape/)
  })

  it("fails rather than treating the page cap as exhaustion", async () => {
    const adapter = createAdapter({ perPage: 1, fetch: respondWith([{ number: 1 }]) })

    await expect(adapter.fetchJobs()).rejects.toThrow(/pagination limit/)
  })
})
