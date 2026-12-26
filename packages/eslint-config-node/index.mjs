import baseConfig from "@oliveiraswell/eslint-config"
import { defineConfig } from "eslint/config"
import n from "eslint-plugin-n"

const nodeConfig = defineConfig([
  baseConfig,
  {
    name: "@oliveiraswell/eslint-config-node",
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    plugins: { n },
    // The `n` rules only track globals that are declared.
    languageOptions: n.configs["flat/recommended"].languageOptions,
    rules: {
      "n/handle-callback-err": "error",
      "n/no-deprecated-api": "error",
      "n/no-exports-assign": "error",
      "n/no-path-concat": "error",
      "n/prefer-promises/dns": "error",
      "n/prefer-promises/fs": "error",
      "preserve-caught-error": "error",
    },
  },
])

export default nodeConfig
