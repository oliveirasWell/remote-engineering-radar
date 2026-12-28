import type { Metadata } from "next"
import { editorialFor } from "@/lib/i18n/editorial"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { TERMS_PATH } from "@/lib/seo/constants"
import { TermsContent } from "./terms-content"

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ lang: string }>
}): Promise<Metadata> => {
  const locale = await routeLocale(params)
  return {
    ...canonicalMetadata(TERMS_PATH, {}, undefined, locale),
    title: messagesFor(locale).navigation.terms,
    description: editorialFor(locale).terms.introduction,
  }
}

const TermsPage = () => <TermsContent />

export default TermsPage
