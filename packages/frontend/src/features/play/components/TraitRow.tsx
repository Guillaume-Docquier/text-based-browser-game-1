import type { LucideIcon } from "lucide-react"
import type { ReactElement, ReactNode } from "react"

export function TraitRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }): ReactElement {
  return (
    <dl className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 text-sm font-medium">
      <dt className="flex items-center gap-2">
        <Icon aria-hidden className="size-4 text-sky-300" />
        {label}
      </dt>
      <dd className="ml-auto font-semibold tabular-nums">{value}</dd>
    </dl>
  )
}
