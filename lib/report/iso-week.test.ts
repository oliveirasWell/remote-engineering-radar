import { formatWeekRange, isoWeek } from "./iso-week"

describe("isoWeek", () => {
  it.each([
    ["2026-12-28T00:00:00Z", "2026-W53", "2026-12-28"],
    ["2027-01-03T23:59:59Z", "2026-W53", "2026-12-28"],
    ["2027-01-04T00:00:00Z", "2027-W01", "2027-01-04"],
    ["2025-12-29T12:00:00Z", "2026-W01", "2025-12-29"],
    ["2026-09-09T12:00:00Z", "2026-W37", "2026-09-07"],
  ])("files %s under %s, starting on %s", (date, week, monday) => {
    expect(isoWeek(new Date(date))).toStrictEqual({
      week,
      start: new Date(`${monday}T00:00:00Z`),
    })
  })

  it.each([
    ["en", "September 7 – 13, 2026"],
    ["pt-BR", "7 – 13 de setembro de 2026"],
  ] as const)("formats Monday to Sunday in %s", (locale, range) => {
    const formatted = formatWeekRange(locale, new Date("2026-09-07T00:00:00Z"))

    expect(formatted.replaceAll(/\s/g, " ")).toBe(range)
  })
})
