"use client"

import Link from "next/link"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { COMPANIES_PATH } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"

const CompanyNotFound = () => {
  const { locale, messages } = useI18n()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-16">
      <p className="text-sm text-muted-foreground">{messages.companies.notFound}</p>
      <Link href={localizedPath(locale, COMPANIES_PATH)} className="text-sm underline">
        {messages.companies.back}
      </Link>
    </main>
  )
}

export default CompanyNotFound
