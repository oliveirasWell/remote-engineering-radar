import type { WeeklyReport } from "./types"

export const TEST_JOB_ID = "abcdef12-3456-4789-abcd-ef1234567890"
export const TEST_REPORT_ERROR_MESSAGE = "Database connection failed: internal diagnostic details"

export const TEST_WEEKLY_REPORT: WeeklyReport = {
  week: "2026-W37",
  start: new Date("2026-09-07T00:00:00Z"),
  inProgress: false,
  total: 3,
  companyCount: 1,
  companies: [{ name: "Acme", slug: "acme", openJobs: 3 }],
  technologies: ["React"],
  countries: ["brazil"],
  focus: [{ slug: "ai", count: 2 }],
  seniority: [{ slug: "senior", count: 3 }],
}
