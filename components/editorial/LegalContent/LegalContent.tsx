"use client"

import type { ReactNode } from "react"
import { EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { CONTACT_EMAIL, TEXT_LINK } from "@/components/site/constants"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { editorialFor } from "@/lib/i18n/editorial"

export const LegalContent = ({
  page,
  children,
}: {
  page: "privacy" | "terms" | "contact"
  children?: ReactNode
}) => {
  const { locale, messages } = useI18n()

  return (
    <EditorialPage {...editorialFor(locale)[page]}>
      {children}
      <p className="text-muted-foreground">
        {messages.about.contactEmailLabel}:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className={TEXT_LINK}>
          {CONTACT_EMAIL}
        </a>
      </p>
    </EditorialPage>
  )
}
