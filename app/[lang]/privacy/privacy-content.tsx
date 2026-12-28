"use client"

import { TEXT_LINK } from "@/components/site/constants"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { editorialFor } from "@/lib/i18n/editorial"
import { LOCALE_COOKIE } from "@/lib/i18n/messages"
import { gaMeasurementId } from "@/components/observability/GoogleAnalytics/constants"
import { CONTACT_EMAIL } from "@/components/site/constants"
import { EditorialPage } from "@/components/editorial/EditorialPage/EditorialPage"

export const PrivacyContent = () => {
  const { locale, messages } = useI18n()
  const { privacy } = editorialFor(locale)
  const measurementId = gaMeasurementId()
  const facts = [
    { label: privacy.cookieLabel, value: LOCALE_COOKIE },
    ...(measurementId ? [{ label: privacy.analyticsLabel, value: measurementId }] : []),
    {
      label: messages.about.contactEmailLabel,
      value: (
        <a href={`mailto:${CONTACT_EMAIL}`} className={TEXT_LINK}>
          {CONTACT_EMAIL}
        </a>
      ),
    },
  ]

  return (
    <EditorialPage {...privacy}>
      <dl className="space-y-3 text-sm">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="font-medium">{label}</dt>
            <dd className="text-muted-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </EditorialPage>
  )
}
