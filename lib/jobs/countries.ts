import { foldText } from "@/lib/text/fold-text/fold-text"

const COUNTRY_ALIASES: Readonly<Record<string, string>> = {
  brazil: "brazil",
  brasil: "brazil",
  br: "brazil",
  chile: "chile",
  cl: "chile",
  argentina: "argentina",
  ar: "argentina",
  mexico: "mexico",
  méxico: "mexico",
  mx: "mexico",
  colombia: "colombia",
  co: "colombia",
  peru: "peru",
  uruguay: "uruguay",
  paraguay: "paraguay",
  "united states": "united-states",
  "united states of america": "united-states",
  "united kingdom": "united-kingdom",
  "united kingdom of great britain and northern ireland": "united-kingdom",
  uk: "united-kingdom",
  usa: "united-states",
  us: "united-states",
  canada: "canada",
  ukraine: "ukraine",
  ua: "ukraine",
  ukr: "ukraine",
  ucrania: "ukraine",
  india: "india",
  in: "india",
  ind: "india",
  egypt: "egypt",
  eg: "egypt",
  egy: "egypt",
  egito: "egypt",
  pakistan: "pakistan",
  pk: "pakistan",
  pak: "pakistan",
  paquistao: "pakistan",
  // Brazilian cities and states boards name without the country (SPEC-037).
  "sao paulo": "brazil",
  sp: "brazil",
  "rio de janeiro": "brazil",
  rj: "brazil",
  "belo horizonte": "brazil",
  mg: "brazil",
  osasco: "brazil",
  barueri: "brazil",
  campinas: "brazil",
  curitiba: "brazil",
  "porto alegre": "brazil",
  florianopolis: "brazil",
  recife: "brazil",
  brasilia: "brazil",
  salvador: "brazil",
  fortaleza: "brazil",
  latam: "latam",
  "latin america": "latam",
  "america latina": "latam",
  worldwide: "worldwide",
  global: "worldwide",
  anywhere: "worldwide",
}

export const normalizeCountryName = (value: string): string | undefined => {
  const key = foldText(value.trim())

  if (!key || key === "remote") {
    return undefined
  }

  if (Object.hasOwn(COUNTRY_ALIASES, key)) {
    return COUNTRY_ALIASES[key]
  }

  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) ? key : key.replaceAll(/\s+/g, "-")
}

export const resolveJobCountries = (input: {
  sourceCountries?: string[]
  location?: string
}): string[] => {
  const candidates = [
    ...(input.sourceCountries ?? []),
    // Parentheses too: "Brazil (São Paulo - Hybrid)".
    ...(input.location?.split(/[,|/()]|\s*-\s*/) ?? []),
  ]

  return [
    ...new Set(
      candidates
        .map((candidate) => normalizeCountryName(candidate))
        .filter((country): country is string => Boolean(country)),
    ),
  ]
}
