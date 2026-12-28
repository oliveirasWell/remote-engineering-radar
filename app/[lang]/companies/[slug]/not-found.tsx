"use client"

import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { CompanyBackLink } from "./company-back-link"

const CompanyNotFound = () => {
  const { messages } = useI18n()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-16">
      <CompanyBackLink />
      <p className="text-sm text-muted-foreground">{messages.companies.notFound}</p>
    </main>
  )
}

export default CompanyNotFound
