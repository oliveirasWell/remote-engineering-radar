import { LegalContent } from "@/components/editorial/LegalContent/LegalContent"
import { editorialMetadata } from "@/lib/seo/editorial-metadata/editorial-metadata"
import { TERMS_PATH } from "@/lib/seo/constants"

export const generateMetadata = editorialMetadata(TERMS_PATH, "terms")

const TermsPage = () => <LegalContent page="terms" />

export default TermsPage
