import { DEFAULT_SITE_ORIGIN, SITE_URL_ERROR } from "../constants"

// Apart from site-origin.ts because next.config.ts cannot load a server-only module.
export const siteOrigin = (): URL => {
  const url = URL.parse(process.env.SITE_URL?.trim() || DEFAULT_SITE_ORIGIN)
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(SITE_URL_ERROR)
  }
  return new URL(url.origin)
}
