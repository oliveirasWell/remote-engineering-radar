import type { Metadata } from "next"
import { editorialFor } from "@/lib/i18n/editorial"
import { messagesFor } from "@/lib/i18n/messages"
import { routeLocale } from "@/lib/i18n/route-locale/route-locale"
import { canonicalMetadata } from "@/lib/seo/canonical-metadata/canonical-metadata"
import { CONTACT_PATH } from "@/lib/seo/constants"
import { ContactContent } from "./contact-content"

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ lang: string }>
}): Promise<Metadata> => {
  const locale = await routeLocale(params)
  return {
    ...canonicalMetadata(CONTACT_PATH, {}, undefined, locale),
    title: messagesFor(locale).navigation.contact,
    description: editorialFor(locale).contact.introduction,
  }
}

const ContactPage = () => <ContactContent />

export default ContactPage
