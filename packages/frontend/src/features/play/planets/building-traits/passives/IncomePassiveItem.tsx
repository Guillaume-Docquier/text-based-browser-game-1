import { Coins } from "lucide-react"
import type { ReactElement } from "react"
import type { IncomePassive } from "shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import { TraitRow } from "@/features/play/components/TraitRow.tsx"

export function IncomePassiveItem({ passive }: { passive: IncomePassive }): ReactElement {
  return <TraitRow icon={Coins} label="Income" value={`+$${passive.credits} per turn`} />
}
