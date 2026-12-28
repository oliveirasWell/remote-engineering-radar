import type { NextConfig } from "next"
import { DEFAULT_SITE_ORIGIN } from "../constants"
import { siteOrigin } from "../site-origin/resolve-site-origin"

type Redirect = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>[number]

// API calls stay put: a 301 turns one-click unsubscribe POSTs into GETs, and
// clients drop Authorization when redirected across origins.
const PAGES_AND_FILES = "/:path((?!api(?:/|$)).*)"

/** Off until SITE_URL names a domain outside vercel.app, so it is safe to deploy before DNS. */
export const hostRedirects = (): Redirect[] => {
  const { origin, hostname } = siteOrigin()
  if (hostname.endsWith(".vercel.app")) {
    return []
  }
  return [new URL(DEFAULT_SITE_ORIGIN).hostname, `www.${hostname}`].map((host) => ({
    source: PAGES_AND_FILES,
    has: [{ type: "host", value: host }],
    destination: `${origin}/:path`,
    statusCode: 301,
  }))
}
