import type { ReactElement } from "react"
import type { Passive } from "shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "shared/domain/world/buildings/passives/PassiveType.ts"
import { IncomePassiveItem } from "./IncomePassiveItem.tsx"

export function renderPassive(passive: Passive, metalDensity: number): ReactElement {
  switch (passive.type) {
    case PassiveType.EXTRACTION:
      return (
        <dl className="flex justify-between gap-3">
          <dt>Extraction per turn</dt>
          <dd className="text-right font-semibold tabular-nums">{metalDensity}</dd>
        </dl>
      )
    case PassiveType.INCOME:
      return <IncomePassiveItem passive={passive} />
  }
}
