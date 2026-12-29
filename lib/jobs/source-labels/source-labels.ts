const JOB_SOURCE_LABELS: Record<string, string> = {
  greenhouse: "Greenhouse",
  ashby: "Ashby",
  lever: "Lever",
  getonbrd: "GetOnBrd",
  hackernews: "Hacker News",
  himalayas: "Himalayas",
  jobicy: "Jobicy",
  jooble: "Jooble",
  frontendbr: "frontendbr",
  quave: "quave",
  ycombinator: "Y Combinator",
  weworkremotely: "We Work Remotely",
}

export const jobSourceLabel = (source: string): string => JOB_SOURCE_LABELS[source] ?? source
