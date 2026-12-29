import { EN_MESSAGES } from "@/lib/i18n/messages"
import { laneLabel } from "./lane-label"

const { focus, countries } = EN_MESSAGES

describe("laneLabel", () => {
  it.each([
    [{}, ""],
    [{ focus: "engineering" as const }, focus.engineering],
    [{ country: "brazil" as const }, countries.brazil],
    [
      { focus: "engineering" as const, country: "brazil" as const },
      `${focus.engineering} · ${countries.brazil}`,
    ],
  ])("names %j", (lane, label) => {
    expect(laneLabel(EN_MESSAGES, lane)).toBe(label)
  })
})
