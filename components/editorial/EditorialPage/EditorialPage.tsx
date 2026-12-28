import type { ReactNode } from "react"
import { PageTitle } from "@oliveiraswell/ds"
import type { EditorialDocument } from "@/lib/i18n/editorial"

export const EDITORIAL_LINK = "text-muted-foreground underline underline-offset-2"

export const EditorialPage = ({
  title,
  introduction,
  sections,
  children,
}: EditorialDocument & { children: ReactNode }) => (
  <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-6 py-16">
    <header className="flex flex-col gap-2">
      <PageTitle as="h1">{title}</PageTitle>
      <p className="text-lg text-muted-foreground">{introduction}</p>
    </header>
    {sections.map((section) => (
      <section key={section.title} className="space-y-3">
        <h2 className="text-xl font-semibold">{section.title}</h2>
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph} className="text-muted-foreground">
            {paragraph}
          </p>
        ))}
        {section.links?.map(({ label, href }) => (
          <p key={href}>
            <a href={href} target="_blank" rel="noreferrer" className={EDITORIAL_LINK}>
              {label}
            </a>
          </p>
        ))}
      </section>
    ))}
    {children}
  </main>
)
