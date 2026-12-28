"use client"

import { TEXT_LINK } from "@/components/site/constants"
import { EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { CONTACT_EMAIL } from "@/components/site/constants"
import { editorialFor } from "@/lib/i18n/editorial"

export const LegalContent = ({ page }: { page: "terms" | "contact" }) => {
  const { locale, messages } = useI18n()

  return (
    <EditorialPage {...editorialFor(locale)[page]}>
      <p className="text-muted-foreground">
        {messages.about.contactEmailLabel}:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className={TEXT_LINK}>
          {CONTACT_EMAIL}
        </a>
      </p>
    </EditorialPage>
  )
}
