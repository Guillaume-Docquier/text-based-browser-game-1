import type { ReactElement } from "react"
import type { Passive } from "shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "shared/domain/world/buildings/passives/PassiveType.ts"
import { IncomePassiveItem } from "./IncomePassiveItem.tsx"

export function renderPassive(passive: Passive): ReactElement {
  switch (passive.type) {
    case PassiveType.INCOME:
      return <IncomePassiveItem passive={passive} />
  }
}
