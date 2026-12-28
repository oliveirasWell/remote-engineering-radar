import type { Db } from "@/lib/db/client"
import { NEVER_CONFIRMED_RETENTION_MS } from "../constants"

/**
 * A chosen lane (`focus`) is only written on confirmation and survives
 * unsubscribing, so its absence means the address never confirmed.
 */
export const purgeNeverConfirmedSignUps = async (db: Db, now: Date = new Date()): Promise<number> =>
  (
    await db.newsletterSubscription.deleteMany({
      where: {
        confirmedAt: null,
        focus: null,
        updatedAt: { lt: new Date(now.getTime() - NEVER_CONFIRMED_RETENTION_MS) },
      },
    })
  ).count
