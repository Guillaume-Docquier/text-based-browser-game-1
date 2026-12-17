import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Passive } from "#shared/domain/world/buildings/passives/Passive.ts"
import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { GrantCreditsEffect } from "#shared/turn-resolution/effects/variants/GrantCreditsEffect.ts"

export function buildingToEffects({ playerId, building }: { playerId: PlayerId | null; building: Building }): Effect[] {
  if (playerId === null) {
    return []
  }

  return BuildingTraits[building.type].passives.map((passive) => passiveToEffect(building.id, playerId, passive))
}

function passiveToEffect(sourceRef: string, playerId: PlayerId, passive: Passive): Effect {
  switch (passive.type) {
    case PassiveType.INCOME:
      return GrantCreditsEffect.create({ sourceRef, playerId, credits: passive.credits })
  }
}
