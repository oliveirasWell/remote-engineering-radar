import { needsEntry } from "./needs-entry"

const PACKAGE = "@oliveiraswell/ds"
const SRC_FILE = "packages/design-system/src/Button/Button.tsx"
const entry = (name: string) => `---\n'${name}': minor\n---\n\nAdd a thing to it.\n`

const run = (overrides: Partial<Parameters<typeof needsEntry>[0]>) =>
  needsEntry({ changedFiles: [], entryContents: [], labels: [], ...overrides })

describe("needsEntry", () => {
  it("requires an entry when a published source file changes", () => {
    expect(run({ changedFiles: [SRC_FILE] })).toBe(true)
  })

  it.each(["packages/design-system/theme.css", "packages/design-system/src/index.ts"])(
    "treats %s as published",
    (file) => {
      expect(run({ changedFiles: [file] })).toBe(true)
    },
  )

  it.each([
    "packages/design-system/src/Button/Button.stories.tsx",
    "packages/design-system/src/Button/Button.test.tsx",
    "packages/design-system/src/Introduction.mdx",
    "packages/design-system/.storybook/main.ts",
    "packages/design-system/README.md",
    "app/page.tsx",
  ])("does not require an entry for %s", (file) => {
    expect(run({ changedFiles: [file] })).toBe(false)
  })

  it("passes when an entry names the package", () => {
    expect(run({ changedFiles: [SRC_FILE], entryContents: [entry(PACKAGE)] })).toBe(false)
  })

  it("fails when the only entry names another package", () => {
    expect(run({ changedFiles: [SRC_FILE], entryContents: [entry("left-pad")] })).toBe(true)
  })

  it.each([
    "packages/eslint-config/index.mjs",
    "packages/eslint-config/prettier.cjs",
    "packages/eslint-config-next/index.mjs",
    "packages/eslint-config-node/package.json",
  ])("requires an entry when %s changes", (file) => {
    expect(run({ changedFiles: [file] })).toBe(true)
  })

  it("requires one entry per changed package", () => {
    const changedFiles = [SRC_FILE, "packages/eslint-config/index.mjs"]
    const lintEntry = entry("@oliveiraswell/eslint-config")

    expect(run({ changedFiles, entryContents: [lintEntry] })).toBe(true)
    expect(run({ changedFiles, entryContents: [lintEntry, entry(PACKAGE)] })).toBe(false)
  })

  it("skips the check with the no-release label", () => {
    expect(run({ changedFiles: [SRC_FILE], labels: ["no-release"] })).toBe(false)
  })
})
