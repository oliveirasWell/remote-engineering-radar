"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { Button, PageTitle } from "@oliveiraswell/ds"

const PageError = ({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) => {
  const { messages } = useI18n()
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <PageTitle as="h1" className="text-2xl font-semibold">
        {messages.globalError.title}
      </PageTitle>
      <p className="text-muted-foreground" role="alert">
        {messages.globalError.description}
      </p>
      <Button type="button" onClick={retry} variant="primary">
        {messages.globalError.retry}
      </Button>
    </main>
  )
}

export default PageError
