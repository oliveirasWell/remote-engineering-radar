"use client"

import { LegalContent } from "@/components/editorial/LegalContent/LegalContent"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { gaMeasurementId } from "@/components/observability/GoogleAnalytics/constants"
import { editorialFor } from "@/lib/i18n/editorial"
import { LOCALE_COOKIE } from "@/lib/i18n/messages"

export const PrivacyContent = () => {
  const { locale } = useI18n()
  const { privacy } = editorialFor(locale)
  const measurementId = gaMeasurementId()
  const facts = [
    { label: privacy.cookieLabel, value: LOCALE_COOKIE },
    ...(measurementId ? [{ label: privacy.analyticsLabel, value: measurementId }] : []),
  ]

  return (
    <LegalContent page="privacy">
      <dl className="space-y-3 text-sm">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="font-medium">{label}</dt>
            <dd className="text-muted-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </LegalContent>
  )
}
