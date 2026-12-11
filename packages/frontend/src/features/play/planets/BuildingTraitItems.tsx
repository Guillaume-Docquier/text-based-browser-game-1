import { Children, type ReactElement } from "react"
import type { Ability } from "shared/domain/world/buildings/abilities/Ability.ts"
import { AbilityType } from "shared/domain/world/buildings/abilities/AbilityType.ts"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { Modifier } from "shared/domain/world/buildings/modifiers/Modifier.ts"
import { ModifierType } from "shared/domain/world/buildings/modifiers/ModifierType.ts"
import type { Passive } from "shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "shared/domain/world/buildings/passives/PassiveType.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import type { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { Button } from "@/components/button.tsx"
import { Select, SelectTrigger, SelectValue } from "@/components/select.tsx"

export function BuildingTraitItems({ traits }: { traits: (typeof BuildingTraits)[BuildingType] }): ReactElement | null {
  const items = [...traits.modifiers.map(renderModifier), ...traits.passives.map(renderPassive), ...traits.abilities.map(renderAbility)]
  if (items.length === 0) {
    return null
  }

  return (
    <ul aria-label="Building traits" className="mt-5 space-y-4 border-t pt-4 text-sm">
      {Children.map(items, (item) => (
        <li>{item}</li>
      ))}
    </ul>
  )
}

function renderModifier(modifier: Modifier): ReactElement {
  switch (modifier.type) {
    case ModifierType.CONSTRUCTION_CAPACITY:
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
}

function renderPassive(passive: Passive): ReactElement {
  switch (passive.type) {
    case PassiveType.INCOME:
      return (
        <dl className="flex justify-between gap-3">
          <dt>Income per turn</dt>
          <dd className="text-right font-semibold tabular-nums">+{passive.credits} credits</dd>
        </dl>
      )
  }
}

function renderAbility(ability: Ability): ReactElement {
  switch (ability.type) {
    case AbilityType.BUILD_SHIP:
      return (
        <div className="space-y-4">
          <h4 className="font-heading text-base font-semibold">Build ship</h4>
          <div className="space-y-2">
            <p className="text-muted-foreground">Ship type</p>
            <Select disabled defaultValue={ShipType.SCOUT} items={[{ value: ShipType.SCOUT, label: "Scout" }]}>
              <SelectTrigger aria-label="Ship type" className="w-full">
                <SelectValue />
              </SelectTrigger>
            </Select>
          </div>
          <dl className="flex justify-between gap-3">
            <dt>Cost</dt>
            <dd className="font-semibold">X credits</dd>
          </dl>
          <Button type="button" disabled className="h-auto min-h-9 w-full py-2 whitespace-normal">
            Submit build order
          </Button>
        </div>
      )
  }
}
