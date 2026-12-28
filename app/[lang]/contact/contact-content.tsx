"use client"

import { EDITORIAL_LINK, EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { CONTACT_EMAIL, REPOSITORY_URL } from "@/components/site/constants"
import { editorialFor } from "@/lib/i18n/editorial"
import { isSafeExternalUrl } from "@/lib/urls/external-url"

export const ContactContent = () => {
  const { locale, messages } = useI18n()
  const { contact } = editorialFor(locale)

  return (
    <EditorialPage {...contact}>
      <p className="text-muted-foreground">
        {messages.about.contactEmailLabel}:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className={EDITORIAL_LINK}>
          {CONTACT_EMAIL}
        </a>
      </p>
      {isSafeExternalUrl(REPOSITORY_URL) ? (
        <p>
          <a
            href={`${REPOSITORY_URL}/issues`}
            target="_blank"
            rel="noreferrer"
            className={EDITORIAL_LINK}
          >
            {contact.issuesLabel}
          </a>
        </p>
      ) : null}
    </EditorialPage>
  )
}
