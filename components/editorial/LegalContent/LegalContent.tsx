"use client"

import type { ReactNode } from "react"
import { EDITORIAL_LINK, EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { CONTACT_EMAIL } from "@/components/site/constants"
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
        <a href={`mailto:${CONTACT_EMAIL}`} className={EDITORIAL_LINK}>
          {CONTACT_EMAIL}
        </a>
      </p>
    </EditorialPage>
  )
}
