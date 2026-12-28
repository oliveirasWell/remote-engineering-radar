import { PrivacyContent } from "./privacy-content"
import { editorialMetadata } from "@/lib/seo/editorial-metadata/editorial-metadata"
import { PRIVACY_PATH } from "@/lib/seo/constants"

export const generateMetadata = editorialMetadata(PRIVACY_PATH, "privacy")

const PrivacyPage = () => <PrivacyContent />

export default PrivacyPage
