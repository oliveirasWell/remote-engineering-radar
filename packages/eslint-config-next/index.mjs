import baseConfig from "@oliveiraswell/eslint-config"
import { defineConfig } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"

const nextConfig = defineConfig([
  // The base config registers its own `@typescript-eslint`; ESLint rejects a
  // second copy of a plugin.
  nextVitals.filter(({ name }) => name !== "next/typescript"),
  baseConfig,
  {
    name: "@oliveiraswell/eslint-config-next",
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "import/first": "error",
      "react/destructuring-assignment": ["error", "always"],
      "react/jsx-boolean-value": "error",
      "react/jsx-no-useless-fragment": ["error", { allowExpressions: true }],
      "react/no-unstable-nested-components": "error",
      "react/self-closing-comp": "error",
      // React Compiler rule missing from the Next preset.
      "react-hooks/void-use-memo": "error",
    },
  },
])

export default nextConfig
