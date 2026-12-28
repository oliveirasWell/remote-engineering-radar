# SPEC-011 — Jobs page

## Goal

List all active relevant jobs with filters and score ordering.

## Acceptance

- All relevant jobs displayed
- Filters work (technology, seniority, remote, location, minimum score)
- Score ordering works
- Text search (`q`) matches every word against the job title or company name
- Results are paged by 100 (`page`, capped) with a total count; `q` and page 2+ are noindex
- Stale/inactive jobs are handled correctly
- Job detail page at `/jobs/[id]`

## Eval commands

```bash
pnpm test
pnpm check
pnpm build
```
