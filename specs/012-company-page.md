# SPEC-012 — Company page

## Goal

List companies with hiring signals and supporting evidence.

## Acceptance

- Company hiring signals displayed
- Relevant jobs displayed
- Evidence/source links displayed

## Routes

- `/companies` and `/pt-BR/companies`: every company with an active remote job.
- `/companies/[slug]`: one company. Unknown or without active jobs is a 404.
- Both are in the sitemap under the same rule.

## Eval commands

```bash
pnpm test
pnpm check
pnpm build
```
