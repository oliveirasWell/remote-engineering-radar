"use client"

import { TOUCH_LINK } from "@/components/site/constants"
import { NavLink } from "@/components/site/NavLink/NavLink"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"
import { areaUrl } from "@/lib/area/area-url/area-url"
import { useI18n } from "@/components/i18n/I18nProvider/I18nProvider"
import { LanguageLinks, LanguagePicker } from "@/components/i18n/LanguagePicker/LanguagePicker"
import { localizedPath, unlocalizedPath } from "@/lib/i18n/localized-path/localized-path"
import { SiteWordmark } from "@/components/site/SiteWordmark/SiteWordmark"
import { GUIDE_PATH } from "@/lib/seo/constants"

const NavigationLinks = ({ pathname }: { pathname?: string | null }) => {
  const { locale, messages } = useI18n()
  // A separate application, so a plain anchor.
  const areaHref = areaUrl()
  const sharedPath = pathname ? unlocalizedPath(pathname) : undefined
  const links = [
    { href: "/", label: messages.navigation.companies },
    { href: "/jobs", label: messages.navigation.jobs },
    { href: GUIDE_PATH, label: messages.navigation.guide },
    { href: "/about", label: messages.navigation.about },
  ]

  return (
    <nav
      aria-label={messages.navigation.label}
      className="flex flex-wrap items-center gap-4 text-sm"
    >
      {links.map(({ href, label }) => {
        const selected = sharedPath === href || (href !== "/" && sharedPath?.startsWith(`${href}/`))

        return (
          <NavLink
            key={href}
            href={localizedPath(locale, href)}
            current={selected ? "page" : undefined}
          >
            {label}
          </NavLink>
        )
      })}
      {areaHref ? (
        <a href={areaHref} rel="nofollow" className={TOUCH_LINK}>
          {messages.navigation.area}
        </a>
      ) : null}
    </nav>
  )
}

const ActiveNavigation = () => <NavigationLinks pathname={usePathname()} />

export const SiteHeader = () => {
  const { locale } = useI18n()
  return (
    <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
      <Link href={localizedPath(locale, "/")} className="inline-flex min-h-touch items-center">
        <SiteWordmark className="text-base" />
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        {/* Dynamic job routes suspend pathname reads during prerendering. */}
        <Suspense fallback={<NavigationLinks />}>
          <ActiveNavigation />
        </Suspense>
        <Suspense fallback={<LanguageLinks sharedPath="/" />}>
          <LanguagePicker />
        </Suspense>
      </div>
    </header>
  )
}
