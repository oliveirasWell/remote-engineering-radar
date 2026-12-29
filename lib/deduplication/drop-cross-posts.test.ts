import type { NormalizedJob } from "../sources/types"
import { dropCrossPosts } from "./drop-cross-posts"

const post = (source: string, sourceJobId: string, title = "Product Engineer"): NormalizedJob => ({
  source,
  sourceJobId,
  company: { name: "JotPsych" },
  title,
  url: `https://github.com/${source}/vagas/issues/${sourceJobId}`,
  technologies: [],
})

describe("dropCrossPosts", () => {
  it("keeps the copy of the first repository that carries a post", () => {
    const original = post("frontendbr", "1")
    const other = post("backend-br", "3", "Backend Engineer")

    expect(dropCrossPosts([original, post("backend-br", "2"), other])).toEqual([original, other])
  })

  it("keeps the next copy when an earlier repository returned nothing", () => {
    const survivor = post("backend-br", "2")

    expect(dropCrossPosts([survivor, post("react-brasil", "4")])).toEqual([survivor])
  })

  it("leaves repeats inside one repository and other sources alone", () => {
    const jobs = [post("frontendbr", "1"), post("frontendbr", "5"), post("quave", "6")]

    expect(dropCrossPosts(jobs)).toEqual(jobs)
  })
})
