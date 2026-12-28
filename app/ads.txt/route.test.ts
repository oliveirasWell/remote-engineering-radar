import { GET } from "./route"

const PUBLISHER_ID = "pub-1234567890123456"
const ENV_NAME = "ADSENSE_PUBLISHER_ID"

afterEach(() => vi.unstubAllEnvs())

it.each([PUBLISHER_ID, `ca-${PUBLISHER_ID}`, ` ${PUBLISHER_ID} `])(
  "lists the publisher for %j",
  async (value) => {
    vi.stubEnv(ENV_NAME, value)
    const response = GET()
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600")
    expect(await response.text()).toBe(`google.com, ${PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n`)
  },
)

it.each(["", "pub-123", "1234567890123456", `${PUBLISHER_ID}\nevil.com, x, DIRECT`])(
  "is missing for %j",
  (value) => {
    vi.stubEnv(ENV_NAME, value)
    expect(GET().status).toBe(404)
  },
)
