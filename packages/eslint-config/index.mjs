import js from "@eslint/js"
import { defineConfig, globalIgnores } from "eslint/config"
import functional from "eslint-plugin-functional"
import sonarjs from "eslint-plugin-sonarjs"
import unicorn from "eslint-plugin-unicorn"
import tseslint from "typescript-eslint"

/**
 * Imperative control flow we do not want back. A bounded `for (let page = 1;
 * page <= max; ...)` in a paginated fetcher stays legal; an unbounded one
 * never is. Index loops over an array are caught by `unicorn/no-for-loop`.
 */
export const BANNED_CONTROL_FLOW = [
  {
    selector: "ForStatement[test=null]",
    message:
      "No `for (;;)`. Give the loop a bound, or use a named recursive step for keyset pagination.",
  },
  {
    selector: "ForInStatement",
    message: "No for...in. Use Object.keys/entries, which skip the prototype chain.",
  },
  {
    selector: "DoWhileStatement",
    message: "No do...while. Use an array operation or a named recursive step.",
  },
  {
    selector: "LabeledStatement",
    message: "No labels. Extract a function and return from it.",
  },
  {
    selector: "WithStatement",
    message: "No with.",
  },
]

/**
 * A data loop is a transformation, and map/filter/reduce/flatMap/forEach say
 * so in one expression. `for...of` stays legal when it awaits, because that
 * is how sequential work is written and a promise-chaining reduce is worse.
 */
export const NO_DATA_LOOPS = {
  selector: "ForOfStatement:not(:has(AwaitExpression))",
  message:
    "Use map/filter/reduce/flatMap/forEach for a data loop. Keep for...of for sequential awaits.",
}

const baseConfig = defineConfig([
  globalIgnores([
    "**/.next/**",
    "**/.turbo/**",
    "**/build/**",
    "**/coverage/**",
    "**/dist/**",
    "**/next-env.d.ts",
    "**/out/**",
  ]),
  {
    name: "@oliveiraswell/eslint-config",
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    extends: [js.configs.recommended, sonarjs.configs.recommended],
    plugins: { functional, unicorn },
    rules: {
      // Needs a list of globals per file; TypeScript already reports these.
      "no-undef": "off",
      // sonarjs has the same check.
      "no-control-regex": "off",

      // Braces and explicit blocks: no single-statement if/else/for bodies.
      curly: ["error", "all"],
      "no-lonely-if": "error",
      "no-else-return": ["error", { allowElseIf: false }],

      // Less code for the same result.
      "arrow-body-style": ["error", "as-needed"],
      "no-unneeded-ternary": "error",
      "no-useless-computed-key": "error",
      "no-useless-concat": "error",
      "no-useless-rename": "error",
      "no-useless-return": "error",
      "object-shorthand": "error",
      "prefer-object-spread": "error",
      "sonarjs/prefer-immediate-return": "error",
      "unicorn/no-useless-spread": "error",
      "unicorn/prefer-includes": "error",

      // Control flow.
      "no-restricted-syntax": ["error", ...BANNED_CONTROL_FLOW, NO_DATA_LOOPS],
      "unicorn/no-for-loop": "error",
      "unicorn/prefer-array-find": "error",
      "unicorn/prefer-array-some": "error",
      "unicorn/prefer-array-flat-map": "error",
      "unicorn/prefer-at": "error",
      "unicorn/prefer-spread": "error",
      "unicorn/no-array-push-push": "error",
      "unicorn/no-lonely-if": "error",
      "unicorn/no-negated-condition": "error",
      "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
      "unicorn/prefer-ternary": "error",
      "unicorn/throw-new-error": "error",
      "unicorn/no-instanceof-builtins": "error",
      "unicorn/prefer-string-replace-all": "error",
      "unicorn/prefer-node-protocol": "error",
      "unicorn/prefer-optional-catch-binding": "error",
      "unicorn/explicit-length-check": "error",

      // Functional style: values are not reassigned or mutated in place.
      "functional/no-let": "error",
      "prefer-const": "error",
      "no-var": "error",
      "no-param-reassign": ["error", { props: true }],
      "prefer-arrow-callback": ["error", { allowNamedFunctions: false }],
      "func-style": ["error", "expression", { allowArrowFunctions: true }],

      "no-console": ["error", { allow: ["info", "warn", "error"] }],
      eqeqeq: ["error", "always", { null: "ignore" }],
      yoda: "error",

      // Ceilings are pinned at the radar's worst function: lower them as those
      // are split up, never raise them.
      complexity: ["error", 19],
      "max-depth": ["error", 3],
      "max-nested-callbacks": ["error", 3],
      "max-statements": ["error", 50],
      "sonarjs/cognitive-complexity": ["error", 21],
      "sonarjs/no-identical-functions": "error",
      // How these codebases write i18n and route params.
      "sonarjs/no-nested-template-literals": "off",
      "sonarjs/use-type-alias": "off",
      // Reports `_` names; `@typescript-eslint/no-unused-vars` covers the rest.
      "sonarjs/no-unused-vars": "off",
    },
  },
  {
    name: "@oliveiraswell/eslint-config/typescript",
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    extends: [tseslint.configs.recommended],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    name: "@oliveiraswell/eslint-config/tests",
    files: ["**/*.test.{js,jsx,mjs,ts,tsx,mts}"],
    rules: {
      // Security hotspots in tests are fixtures, not findings.
      "sonarjs/no-duplicate-string": "off",
      "sonarjs/no-hardcoded-ip": "off",
      "sonarjs/no-hardcoded-passwords": "off",
      "sonarjs/no-clear-text-protocols": "off",
      "sonarjs/no-os-command-from-path": "off",
      "no-regex-spaces": "off",
      "sonarjs/no-regex-spaces": "off",
      "sonarjs/sql-queries": "off",
      // `toBe(0.54)` checks an exact expected value.
      "sonarjs/no-floating-point-equality": "off",
      "sonarjs/code-eval": "off",
      "sonarjs/hooks-before-test-cases": "off",
      "functional/no-let": "off",
      "max-nested-callbacks": "off",
      "max-statements": "off",
      "no-restricted-syntax": ["error", ...BANNED_CONTROL_FLOW],
    },
  },
])

export default baseConfig
