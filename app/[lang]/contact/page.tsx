import { LegalContent } from "@/components/editorial/LegalContent/LegalContent"
import { editorialMetadata } from "@/lib/seo/editorial-metadata/editorial-metadata"
import { CONTACT_PATH } from "@/lib/seo/constants"

export const generateMetadata = editorialMetadata(CONTACT_PATH, "contact")

const ContactPage = () => <LegalContent page="contact" />

export default ContactPage
