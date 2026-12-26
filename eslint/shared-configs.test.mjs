import { ESLint } from "eslint"
import { format } from "prettier"
import base from "@oliveiraswell/eslint-config"
import next from "@oliveiraswell/eslint-config-next"
import node from "@oliveiraswell/eslint-config-node"
import prettierConfig from "@oliveiraswell/eslint-config/prettier"

const ruleIds = async ({ config, code, filePath = "lib/example.ts" }) => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    baseConfig: config,
  })
  const [{ messages }] = await eslint.lintText(code, { filePath })
  return messages.map(({ ruleId, message }) => ruleId ?? message)
}

const CONFIGS = [
  ["base", base],
  ["next", next],
  ["node", node],
  ["next and node on the same file", [...next, ...node]],
]

describe.each(CONFIGS)("%s", (_name, config) => {
  it.each([
    ["a rest sibling", "export const omit = ({ at: _at, ...rest }) => rest;\n"],
    ["an argument", "export const first = (a, _b) => a;\n"],
    ["an array item", "export const last = ([_a, b]) => b;\n"],
    [
      "an array item of a const",
      "export const last = (pair) => { const [_a, b] = pair; return b + 1; };\n",
    ],
  ])("allows an unused _ name in %s", async (_title, code) => {
    expect(await ruleIds({ config, code })).toEqual([])
  })

  it.each([
    ["@typescript-eslint/no-unused-vars", "const unused = 1;\n"],
    ["curly", "export const f = (a) => { if (a) return 1; return a.b; };\n"],
    ["functional/no-let", "export let count = 0;\n"],
    ["func-style", "export function f() { return 1; }\n"],
    ["no-restricted-syntax", "export const f = (xs, g) => { for (const x of xs) { g(x); } };\n"],
    ["object-shorthand", "export const f = (a) => ({ a: a });\n"],
  ])("reports %s", async (ruleId, code) => {
    expect(await ruleIds({ config, code })).toContain(ruleId)
  })

  it("allows let and data loops in tests", async () => {
    const code = "let total = 0;\nfor (const n of [1, 2]) { total += n; }\nexport { total };\n"
    const ids = await ruleIds({ config, code, filePath: "lib/a.test.ts" })
    expect(ids).not.toContain("functional/no-let")
    expect(ids).not.toContain("no-restricted-syntax")
  })
})

describe("next", () => {
  it.each([
    [
      "react/no-unstable-nested-components",
      "export const List = () => { const Row = () => <li>a</li>; return <Row />; };\n",
    ],
    ["react/self-closing-comp", 'export const Gap = () => <div className="gap"></div>;\n'],
  ])("reports %s", async (ruleId, code) => {
    expect(await ruleIds({ config: next, code, filePath: "components/a.tsx" })).toContain(ruleId)
  })
})

describe("node", () => {
  it.each([
    [
      "preserve-caught-error",
      'export const f = (g) => { try { return g(); } catch (error) { throw new Error("failed"); } };\n',
    ],
    ["n/no-path-concat", 'export const file = __dirname + "/data.json";\n'],
  ])("reports %s", async (ruleId, code) => {
    expect(await ruleIds({ config: node, code })).toContain(ruleId)
  })
})

describe("prettier", () => {
  it("formats without semicolons, with double quotes and trailing commas", async () => {
    const code = "export const f = (a, b) => g(a, 'x');\n"
    expect(await format(code, { ...prettierConfig, parser: "babel" })).toBe(
      'export const f = (a, b) => g(a, "x")\n',
    )
  })
})
