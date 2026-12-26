import type { ReactElement } from "react"
import type { Passive } from "shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "shared/domain/world/buildings/passives/PassiveType.ts"
import { IncomePassiveItem } from "./IncomePassiveItem.tsx"
import { MetalExtractionPassiveItem } from "./MetalExtractionPassiveItem.tsx"

export function renderPassive(passive: Passive, metalDensity: number): ReactElement {
  switch (passive.type) {
    case PassiveType.METAL_EXTRACTION:
      return <MetalExtractionPassiveItem metalDensity={metalDensity} />
    case PassiveType.INCOME:
      return <IncomePassiveItem passive={passive} />
  }
}
