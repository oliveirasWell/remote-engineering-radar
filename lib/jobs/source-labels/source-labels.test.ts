import { ASHBY_SOURCE_NAME } from "@/lib/sources/ashby/constants"
import { GITHUB_VAGAS_SOURCE_NAMES } from "@/lib/sources/github-vagas/constants"
import { GETONBRD_SOURCE_NAME } from "@/lib/sources/getonbrd/constants"
import { GREENHOUSE_SOURCE_NAME } from "@/lib/sources/greenhouse/constants"
import { HACKER_NEWS_SOURCE_NAME } from "@/lib/sources/hackernews/constants"
import { HIMALAYAS_SOURCE_NAME } from "@/lib/sources/himalayas/constants"
import { JOBICY_SOURCE_NAME } from "@/lib/sources/jobicy/constants"
import { JOOBLE_SOURCE_NAME } from "@/lib/sources/jooble/constants"
import { LEVER_SOURCE_NAME } from "@/lib/sources/lever/constants"
import { QUAVE_SOURCE_NAME } from "@/lib/sources/quave/constants"
import { REALWORKFROMANYWHERE_SOURCE_NAME } from "@/lib/sources/realworkfromanywhere/constants"
import { SMARTRECRUITERS_SOURCE_NAME } from "@/lib/sources/smartrecruiters/constants"
import { WEWORKREMOTELY_SOURCE_NAME } from "@/lib/sources/weworkremotely/constants"
import { YCOMBINATOR_SOURCE_NAME } from "@/lib/sources/ycombinator/constants"
import { jobSourceLabel } from "./source-labels"

const SOURCE_NAMES = [
  GREENHOUSE_SOURCE_NAME,
  ASHBY_SOURCE_NAME,
  LEVER_SOURCE_NAME,
  GETONBRD_SOURCE_NAME,
  HACKER_NEWS_SOURCE_NAME,
  HIMALAYAS_SOURCE_NAME,
  JOBICY_SOURCE_NAME,
  JOOBLE_SOURCE_NAME,
  ...GITHUB_VAGAS_SOURCE_NAMES,
  QUAVE_SOURCE_NAME,
  YCOMBINATOR_SOURCE_NAME,
  WEWORKREMOTELY_SOURCE_NAME,
  SMARTRECRUITERS_SOURCE_NAME,
  REALWORKFROMANYWHERE_SOURCE_NAME,
]

const UNKNOWN_SOURCE = "custom-board"

describe("jobSourceLabel", () => {
  it("names every ingest source and leaves an unknown slug unchanged", () => {
    for (const source of SOURCE_NAMES) {
      expect(jobSourceLabel(source).length).toBeGreaterThan(0)
    }
    expect(jobSourceLabel(GREENHOUSE_SOURCE_NAME)).toBe("Greenhouse")
    expect(jobSourceLabel(YCOMBINATOR_SOURCE_NAME)).toBe("Y Combinator")
    expect(jobSourceLabel(WEWORKREMOTELY_SOURCE_NAME)).toBe("We Work Remotely")
    expect(jobSourceLabel(SMARTRECRUITERS_SOURCE_NAME)).toBe("SmartRecruiters")
    expect(jobSourceLabel(REALWORKFROMANYWHERE_SOURCE_NAME)).toBe("Real Work From Anywhere")
    expect(jobSourceLabel(UNKNOWN_SOURCE)).toBe(UNKNOWN_SOURCE)
  })
})
