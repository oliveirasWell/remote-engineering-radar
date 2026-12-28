"use client"

import Link from "next/link"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { COMPANIES_PATH } from "@/lib/companies/company-path"
import { localizedPath } from "@/lib/i18n/localized-path/localized-path"

export const CompanyBackLink = () => {
  const { locale, messages } = useI18n()
  return (
    <p className="text-sm text-muted-foreground">
      <Link href={localizedPath(locale, COMPANIES_PATH)} className="underline underline-offset-2">
        {messages.companies.back}
      </Link>
    </p>
  )
}
