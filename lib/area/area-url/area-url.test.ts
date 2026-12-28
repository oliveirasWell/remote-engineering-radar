import { areaNewsletterUrl, areaSaveUrl, areaUrl } from "./area-url"

const AREA_URL = "https://area.example"
const stubArea = (value: string) => vi.stubEnv("NEXT_PUBLIC_AREA_URL", value)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("members area URLs", () => {
  it.each(["", "   ", "area.example", "javascript:alert(1)", "https://"])(
    "treats %j as not configured",
    (value) => {
      stubArea(value)

      expect(areaUrl()).toBeUndefined()
      expect(areaSaveUrl()).toBeUndefined()
      expect(areaNewsletterUrl({ locale: "en" })).toBeUndefined()
    },
  )

  it.each([AREA_URL, `  ${AREA_URL}/ `])("builds every destination from %j", (value) => {
    stubArea(value)

    expect(areaUrl()).toBe(AREA_URL)
    expect(areaSaveUrl()).toBe(`${AREA_URL}/save`)
    expect(areaNewsletterUrl({ focus: "engineering", country: "brazil", locale: "pt-BR" })).toBe(
      `${AREA_URL}/newsletter?focus=engineering&country=brazil&locale=pt-BR`,
    )
    expect(areaNewsletterUrl({ locale: "en" })).toBe(`${AREA_URL}/newsletter?locale=en`)
  })
})
