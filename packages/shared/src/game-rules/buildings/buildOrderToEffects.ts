import type { ConstructionOrder } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingTraits } from "#shared/game-rules/buildings/BuildingTraits.ts"
import type { Effect } from "#shared/game-rules/effects/Effect.ts"
import { ConstructBuildingEffect } from "#shared/game-rules/effects/variants/ConstructBuildingEffect.ts"
import { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"

export function buildOrderToEffects({ id, playerId, planetId, area, buildingType }: ConstructionOrder): readonly Effect[] {
  return [
    SpendCreditsEffect.create({ playerId, credits: BuildingTraits[buildingType].baseCost }),
    ConstructBuildingEffect.create({ id: BuildingIdSchema.parse(id), planetId, area, type: buildingType }),
  ]
}
