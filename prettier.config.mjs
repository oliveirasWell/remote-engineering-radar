import sharedConfig from "@oliveiraswell/eslint-config/prettier"

/** @type {import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions} */
const config = {
  ...sharedConfig,
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindFunctions: ["clsx", "cva", "cn"],
  tailwindStylesheet: "./app/globals.css",
}

export default config
