import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { CreditTransactionEffect } from "#shared/turn-resolution/effects/variants/CreditTransactionEffect.ts"
import { ExtractMetalEffect } from "./variants/ExtractMetalEffect.ts"

type OwnedPlanet = Planet & { readonly ownerPlayerId: PlayerId }

export function buildingToEffects(building: Building, planet: Planet): Effect[] {
  if (!hasOwner(planet)) {
    return []
  }
  return BuildingTraits[building.type].passives.flatMap((passive) => passiveToEffects(building, planet, passive))
}

function hasOwner(planet: Planet): planet is OwnedPlanet {
  return planet.ownerPlayerId !== null
}

function passiveToEffects(building: Building, planet: OwnedPlanet, passive: Passive): Effect[] {
  switch (passive.type) {
    case PassiveType.INCOME:
      return [CreditTransactionEffect.credit({ sourceRef: building.id, playerId: planet.ownerPlayerId, credits: passive.credits })]
    case PassiveType.METAL_EXTRACTION:
      return [ExtractMetalEffect.create({ sourceRef: building.id, planetId: planet.id, amount: planet.metalDensity })]
  }
}
