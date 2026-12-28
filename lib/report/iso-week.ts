import type { Locale } from "@/lib/i18n/messages"

const DAY_MS = 1000 * 60 * 60 * 24
const WEEK_MS = DAY_MS * 7

const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_MS)

export const isoDay = (date: Date): string => date.toISOString().slice(0, 10)

export const weekEnd = (start: Date): Date => addDays(start, 6)

/** The UTC ISO 8601 week holding this instant. */
export const isoWeek = (date: Date): { week: string; start: Date } => {
  const start = addDays(new Date(`${isoDay(date)}T00:00:00Z`), -((date.getUTCDay() + 6) % 7))
  // A week belongs to the year of its Thursday.
  const thursday = addDays(start, 3)
  const year = thursday.getUTCFullYear()
  const number = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / WEEK_MS) + 1
  return { week: `${year}-W${String(number).padStart(2, "0")}`, start }
}

export const formatWeekRange = (locale: Locale, start: Date): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).formatRange(
    start,
    weekEnd(start),
  )
