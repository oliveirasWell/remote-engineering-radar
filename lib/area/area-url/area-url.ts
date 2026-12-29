export const areaUrl = (path = "") => {
  const value = process.env.NEXT_PUBLIC_AREA_URL?.trim() ?? ""
  return /^https?:\/\//.test(value) && URL.canParse(value)
    ? `${new URL(value).origin}${path}`
    : undefined
}
