import { describe, expect, it } from "vitest"
import { createTestDb } from "@/lib/db/test/create-test-db"
import { purgeNeverConfirmedSignUps } from "./purge-never-confirmed-sign-ups"

const NOW = new Date("2026-12-28T11:00:00.000Z")
const DAY_MS = 86_400_000
const STALE = new Date(NOW.getTime() - 8 * DAY_MS)
const RECENT = new Date(NOW.getTime() - 6 * DAY_MS)

describe("purgeNeverConfirmedSignUps", () => {
  it("deletes only week-old sign-ups that never confirmed", async () => {
    const db = await createTestDb()
    await db.newsletterSubscription.createMany({
      data: [
        { email: "stale@example.com", updatedAt: STALE },
        { email: "recent@example.com", updatedAt: RECENT },
        { email: "confirmed@example.com", focus: "react", confirmedAt: STALE, updatedAt: STALE },
        // Unsubscribed: confirmation cleared, chosen lane kept.
        { email: "unsubscribed@example.com", focus: "react", updatedAt: STALE },
      ],
    })

    await expect(purgeNeverConfirmedSignUps(db, NOW)).resolves.toBe(1)

    const kept = await db.newsletterSubscription.findMany({ orderBy: { email: "asc" } })
    expect(kept.map(({ email }) => email)).toEqual([
      "confirmed@example.com",
      "recent@example.com",
      "unsubscribed@example.com",
    ])
  })
})
