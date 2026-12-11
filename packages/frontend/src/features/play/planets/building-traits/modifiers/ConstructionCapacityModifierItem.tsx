import type { ReactElement } from "react"
import type { ConstructionCapacityModifier } from "shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"

export function ConstructionCapacityModifierItem({ modifier }: { modifier: ConstructionCapacityModifier }): ReactElement {
  return (
    <dl className="flex justify-between gap-3">
      <dt>Construction capacity</dt>
      <dd className="font-semibold tabular-nums">
        {modifier.quantity >= 0 ? "+" : ""}
        {modifier.quantity}
      </dd>
    </dl>
  )
}
