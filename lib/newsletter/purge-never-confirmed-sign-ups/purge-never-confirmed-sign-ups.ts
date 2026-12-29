import type { Db } from "@/lib/db/client"
import { NEVER_CONFIRMED_RETENTION_MS } from "../constants"

export const purgeNeverConfirmedSignUps = (db: Db, now: Date = new Date()) =>
  db.newsletterSubscription.deleteMany({
    where: {
      confirmedAt: null,
      focus: null,
      updatedAt: { lt: new Date(now.getTime() - NEVER_CONFIRMED_RETENTION_MS) },
    },
  })
