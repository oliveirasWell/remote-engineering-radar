const PUBLISHER_ID_PATTERN = /^(?:ca-)?(pub-\d{16})$/
// Google's certification authority id, the same for every AdSense publisher.
const GOOGLE_CERTIFICATION_ID = "f08c47fec0942fa0"
const CACHE_SECONDS = 3600

export const GET = () => {
  const publisherId = process.env.ADSENSE_PUBLISHER_ID?.trim().match(PUBLISHER_ID_PATTERN)?.[1]
  if (!publisherId) {
    return new Response(null, { status: 404 })
  }
  return new Response(`google.com, ${publisherId}, DIRECT, ${GOOGLE_CERTIFICATION_ID}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": `public, max-age=${CACHE_SECONDS}`,
    },
  })
}
