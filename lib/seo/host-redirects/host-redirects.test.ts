import {
  getRedirectUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server"
import { DEFAULT_SITE_ORIGIN } from "../constants"
import { hostRedirects } from "./host-redirects"

const CUSTOM_ORIGIN = "https://remote-engineering-radar.me"
const WWW_ORIGIN = "https://www.remote-engineering-radar.me"

afterEach(() => vi.unstubAllEnvs())

const respond = (siteUrl: string, url: string) => {
  vi.stubEnv("SITE_URL", siteUrl)
  return unstable_getResponseFromNextConfig({
    url,
    nextConfig: { redirects: async () => hostRedirects() },
  })
}

it.each([DEFAULT_SITE_ORIGIN, WWW_ORIGIN])("permanently redirects %s", async (from) => {
  for (const path of ["/", "/pt-BR/jobs/1?country=brazil&focus=cloud-ops", "/sitemap.xml"]) {
    const response = await respond(CUSTOM_ORIGIN, `${from}${path}`)
    expect(response.status).toBe(301)
    expect(getRedirectUrl(response)).toBe(`${CUSTOM_ORIGIN}${path}`)
  }
})

it.each(["", DEFAULT_SITE_ORIGIN, "https://radar-preview.vercel.app"])(
  "stays off when SITE_URL is %j",
  async (siteUrl) => {
    for (const from of [DEFAULT_SITE_ORIGIN, WWW_ORIGIN]) {
      expect((await respond(siteUrl, `${from}/jobs`)).status).toBe(200)
    }
  },
)

it("serves the custom origin without redirecting it", async () => {
  expect((await respond(CUSTOM_ORIGIN, `${CUSTOM_ORIGIN}/jobs`)).status).toBe(200)
})

it("keeps API requests on the legacy host", async () => {
  const url = `${DEFAULT_SITE_ORIGIN}/api/newsletter/unsubscribe?token=a`
  expect((await respond(CUSTOM_ORIGIN, url)).status).toBe(200)
})
