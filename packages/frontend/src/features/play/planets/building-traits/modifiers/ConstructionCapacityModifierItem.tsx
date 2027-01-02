import { Blocks } from "lucide-react"
import type { ReactElement } from "react"
import type { ConstructionCapacityModifier } from "shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"
import { TraitRow } from "@/features/play/components/TraitRow.tsx"

export function ConstructionCapacityModifierItem({ modifier }: { modifier: ConstructionCapacityModifier }): ReactElement {
  const value = modifier.quantity >= 0 ? `+${modifier.quantity}` : String(modifier.quantity)
  return <TraitRow icon={Blocks} label="Construction capacity" value={value} />
}
