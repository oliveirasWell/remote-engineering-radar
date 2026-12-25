/** Listing text is untrusted: an unescaped `</script>` would end the element. */
export const JsonLd = ({ data }: { data: object }) => (
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{
      __html: JSON.stringify(data).replaceAll('<', String.raw`\u003c`),
    }}
  />
);
