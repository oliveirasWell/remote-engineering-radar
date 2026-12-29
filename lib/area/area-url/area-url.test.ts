import { areaUrl } from "./area-url"

const AREA_URL = "https://area.example"
const stubArea = (value: string) => vi.stubEnv("NEXT_PUBLIC_AREA_URL", value)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("areaUrl", () => {
  it.each(["", "   ", "area.example", "javascript:alert(1)", "https://"])(
    "treats %j as not configured",
    (value) => {
      stubArea(value)

      expect(areaUrl("/save")).toBeUndefined()
    },
  )

  it.each([AREA_URL, `  ${AREA_URL}/ `])("builds destinations from %j", (value) => {
    stubArea(value)

    expect(areaUrl()).toBe(AREA_URL)
    expect(areaUrl("/save")).toBe(`${AREA_URL}/save`)
  })
})
