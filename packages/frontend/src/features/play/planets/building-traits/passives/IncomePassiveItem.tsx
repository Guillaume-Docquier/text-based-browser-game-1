import type { ReactElement } from "react"
import type { IncomePassive } from "shared/domain/world/buildings/passives/variants/IncomePassive.ts"

export function IncomePassiveItem({ passive }: { passive: IncomePassive }): ReactElement {
  return (
    <dl className="flex justify-between gap-3">
      <dt>Income per turn</dt>
      <dd className="text-right font-semibold tabular-nums">+{passive.credits} credits</dd>
    </dl>
  )
}
