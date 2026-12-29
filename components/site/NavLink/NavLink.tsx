import { cn } from "@oliveiraswell/ds"
import Link from "next/link"
import type { ComponentProps } from "react"
import { TEXT_LINK } from "@/components/site/constants"

type NavLinkProps = ComponentProps<typeof Link> & {
  current?: "page" | "true"
}

export const NavLink = ({ current, className, ...props }: NavLinkProps) => (
  <Link
    aria-current={current}
    className={cn(
      "inline-flex min-h-[44px] items-center",
      current ? "font-semibold text-foreground shadow-[inset_0_-2px_0_var(--primary)]" : TEXT_LINK,
      className,
    )}
    {...props}
  />
)
