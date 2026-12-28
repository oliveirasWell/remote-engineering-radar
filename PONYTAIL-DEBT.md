# Ponytail debt

Deliberate shortcuts marked with `ponytail:` comments, as of 2026-12-23.

| Where                                                 | Shortcut                             | Ceiling                                  | Revisit when                           |
| ----------------------------------------------------- | ------------------------------------ | ---------------------------------------- | -------------------------------------- |
| `app/api/newsletter/subscribe/route.ts:47`            | Best-effort signup cap               | Concurrent bursts can pass it            | Bursts approach Resend's 100/day limit |
| `lib/db/repositories/jobs-repository.ts:535`          | Ambiguous same-title groups are kept | A title alone cannot tell openings apart | Sources share a requisition ID         |
| `lib/ingestion/drop-legacy-geography-countries.ts:43` | One read of every candidate          | About 10k rows                           | The table makes it slow                |

3 markers, 0 with no trigger.
