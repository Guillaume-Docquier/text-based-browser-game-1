import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { BuildStructureOrderDetails } from "./BuildStructureOrderDetails.ts"

export function createBuildStructureOrderDetailsStub(overrides: Partial<BuildStructureOrderDetails> = {}): BuildStructureOrderDetails {
  return {
    type: OrderType.BUILD_STRUCTURE,
    planetId: PlanetId.create(),
    area: AreaNumber.create(2),
    buildingType: BuildingType.MINE,
    ...overrides,
  }
}
