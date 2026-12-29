"use client"

import { Hint } from "@oliveiraswell/ds"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"

export const ReportLoading = ({ report }: { report: "home" | "jobs" }) => {
  const { messages } = useI18n()
  return (
    <Hint role="status" className="text-sm">
      {messages[report].loading}
    </Hint>
  )
}
