import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { ChangeCreditsEffect } from "#shared/turn-resolution/effects/variants/ChangeCreditsEffect.ts"
import { ExtractMetalEffect } from "./variants/ExtractMetalEffect.ts"

export function buildingToEffects(building: Building, planet: Planet): Effect[] {
  return BuildingTraits[building.type].passives.flatMap((passive) => passiveEffects(building, planet, passive))
}

function passiveEffects(building: Building, planet: Planet, passive: Passive): Effect[] {
  switch (passive.type) {
    case PassiveType.INCOME:
      return planet.ownerPlayerId === null
        ? []
        : [ChangeCreditsEffect.grant({ sourceRef: building.id, playerId: planet.ownerPlayerId, credits: passive.credits })]
    case PassiveType.EXTRACTION:
      return [ExtractMetalEffect.create({ sourceRef: building.id, planetId: planet.id, amount: planet.metalDensity })]
  }
}
