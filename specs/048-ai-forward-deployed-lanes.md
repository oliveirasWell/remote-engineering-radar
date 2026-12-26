# AI & ML and Forward Deployed lanes

## Problem

AI and forward deployed roles had no chip. An ML engineer whose body named
Spark, Airflow or Java was also dropped by `isUnrelatedStack` before storage.

## Behavior

- `forward_deployed` (chip "Forward Deployed", slug `forward-deployed`): the
  title names forward deployed, FDE, deployed engineer, applied AI or AI
  deployment, and an engineering position. A bare "Deployment Engineer" also
  needs AI or customer deployments in the body.
- `ai` (chip "AI & ML" / "IA e ML", slug `ai`): the title names an AI term and
  an engineer, developer, architect or scientist.
- Order: recruiting, product, forward deployed, AI, annotation, platform,
  mobile, React. Annotation reads bodies, so AI must come before it; annotation
  titles are vetoed from both new lanes.
- Recruiters, sales, customer success, marketing and designers are vetoed from
  both lanes. QA titles are vetoed from AI.
- When a title names both cloud work and AI, the first one names the job:
  "ML Platform Engineer" is AI; "Platform Engineer, AI" is left to Cloud & Ops,
  which still requires two cloud tools.
- A React title stays React, even with AI in it.
- Portuguese "IA" counts only after a Portuguese job noun; "Des Moines, IA" is
  Iowa.
- Any lane skips `isUnrelatedStack`, so these jobs are now stored. Each lane
  adds 10 points, like Cloud & Ops, so a mid-level remote LATAM role no longer
  scores zero.
- Data migration `048-ai-forward-deployed-lanes` reclassifies active jobs. Jobs
  the ingest dropped earlier return on the next ingest that lists them.

## Sources

- Board seeds for companies with remote AI or forward deployed roles, checked
  on 2026-12-25. Anthropic, Databricks, Nebius and OpenAI are left out because
  their boards exceed `SOURCE_MAX_RESPONSE_BYTES`; Snowflake is within 1% of it.
- The Himalayas browse feed covers about eight hours, so the adapter also reads
  its search API: five queries, at most five pages each. Only results on these
  two lanes are kept. A failed query keeps everything already read. Replaying
  raw search pages applies the same filter.

## Eval

`lib/classification/evals/ai-lanes/` labels synthetic titles with their only
lane. Add every misclassified production title to `cases.ts` before changing a
pattern.

## Known debt

- An "Applied Scientist" title without an AI term is on no lane.
- "Software Engineer at Example AI" reads the company name as the job.
