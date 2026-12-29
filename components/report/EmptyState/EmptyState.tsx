import { Hint } from "@oliveiraswell/ds"
import type { ComponentProps } from "react"
import { NavLink } from "@/components/site/NavLink/NavLink"

type EmptyStateProps = {
  message: string
  action: string
} & Pick<ComponentProps<typeof NavLink>, "href" | "rel">

export const EmptyState = ({ message, action, ...link }: EmptyStateProps) => (
  <div className="flex flex-col items-start text-sm">
    <Hint>{message}</Hint>
    <NavLink {...link}>{action}</NavLink>
  </div>
)
