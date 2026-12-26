import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { needsEntry } from "./needs-entry"

const BASE_REF = process.env.BASE_REF ?? "origin/main"
const PACKAGE_JSON = /^packages\/[^/]+\/package\.json$/
const PUBLISHED_KEYS = ["exports", "dependencies", "peerDependencies"]

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean)

const publishedManifest = (manifest: string) => {
  const parsed = JSON.parse(manifest) as Record<string, unknown>
  return JSON.stringify(PUBLISHED_KEYS.map((key) => parsed[key]))
}

// A version or script change alone is not a change to what consumers get.
const manifestChanged = (file: string) =>
  git("ls-tree", "--name-only", BASE_REF, file).length === 0 ||
  publishedManifest(execFileSync("git", ["show", `${BASE_REF}:${file}`], { encoding: "utf8" })) !==
    publishedManifest(readFileSync(file, "utf8"))

const changedFiles = git("diff", "--name-only", `${BASE_REF}...HEAD`).filter(
  (file) => !PACKAGE_JSON.test(file) || manifestChanged(file),
)
const entryFiles = git(
  "diff",
  "--name-only",
  "--diff-filter=A",
  `${BASE_REF}...HEAD`,
  "--",
  ".changeset/*.md",
).filter((file) => file !== ".changeset/README.md")

const missing = needsEntry({
  changedFiles,
  entryContents: entryFiles.map((file) => readFileSync(file, "utf8")),
  labels: (process.env.PR_LABELS ?? "").split(",").filter(Boolean),
})

if (missing) {
  console.error(
    "This PR changes published package files without a change entry.\n" +
      "Run `pnpm changeset`, or add the no-release label for an internal change.",
  )
  process.exit(1)
}
