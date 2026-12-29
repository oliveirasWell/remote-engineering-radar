import { readdirSync, readFileSync } from "node:fs"
import markdown from "@eslint/markdown"
import nextConfig from "@oliveiraswell/eslint-config-next"
import nodeConfig from "@oliveiraswell/eslint-config-node"
import { defineConfig, globalIgnores } from "eslint/config"
import changesetEntry from "./eslint/rules/changeset-entry.mjs"

const SOURCE_FILES = ["**/*.{js,mjs,ts,tsx,mts}"]

const manifests = readdirSync("packages").map((dir) => ({
  dir,
  ...JSON.parse(readFileSync(`packages/${dir}/package.json`, "utf8")),
}))

const eslintConfig = defineConfig([
  nextConfig,
  {
    files: ["{lib,scripts,eslint}/**/*.{ts,mjs}", "app/**/route.ts"],
    extends: [nodeConfig],
  },
  {
    files: SOURCE_FILES,
    settings: {
      "import/resolver": { typescript: { project: "./tsconfig.json" } },
    },
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./lib/db",
              from: "./components",
              message: "lib/db/ must not depend on the UI layer.",
            },
            {
              target: "./lib/db",
              from: "./app",
              message: "lib/db/ must not depend on the app layer.",
            },
            {
              target: "./components",
              from: "./lib/db",
              message:
                "components/ must not import the database client. Read data in server components or dedicated data modules.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["lib/db/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react/*", "react-dom", "react-dom/*"],
              message: "lib/db/ is framework-free.",
            },
            {
              group: ["next", "next/*"],
              message: "lib/db/ is framework-free aside from server-only.",
            },
            {
              group: ["@/components/*", "@/app/*"],
              message: "lib/db/ must not depend on UI or app layers.",
            },
          ],
        },
      ],
    },
  },
  {
    // Debt, not exemption: these four patterns can backtrack on a long title.
    // They run on titles, not descriptions, so the blast radius is small, but
    // each one still needs rewriting with its normalizer's tests.
    files: [
      "lib/jobs/countries.ts",
      "lib/sources/github-vagas/normalize-github-vagas-issue.ts",
      "lib/sources/hackernews/normalize-hackernews-comment.ts",
    ],
    rules: { "sonarjs/super-linear-regex": "off" },
  },
  {
    // A dev and CI tool that runs the trusted `git` of its own environment.
    files: ["scripts/check-changeset.ts"],
    rules: { "sonarjs/no-os-command-from-path": "off" },
  },
  {
    // Scripts are CLIs: their output is the product.
    files: ["scripts/**/*.ts"],
    rules: { "no-console": "off" },
  },
  {
    files: [".changeset/*.md", "packages/*/CHANGELOG.md"],
    ignores: [".changeset/README.md"],
    plugins: {
      markdown,
      "ds-release": { rules: { "changeset-entry": changesetEntry } },
    },
    language: "markdown/commonmark",
    languageOptions: { frontmatter: "yaml" },
    rules: {
      "ds-release/changeset-entry": ["error", { packages: manifests.map(({ name }) => name) }],
      "markdown/no-empty-links": "error",
      "markdown/heading-increment": "error",
      "markdown/no-duplicate-headings": ["error", { checkSiblingsOnly: true }],
    },
  },
  ...manifests.map(({ dir, version }) => ({
    files: [`packages/${dir}/CHANGELOG.md`],
    rules: { "ds-release/changeset-entry": ["error", { version }] },
  })),
  globalIgnores(["brag-output/**", "brag-output-*/**", "packages/*/storybook-static/**"]),
])

export default eslintConfig
