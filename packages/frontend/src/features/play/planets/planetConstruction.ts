import type { Building, BuildStructureOrder, Planet } from "@api-types"
import { Result } from "@guillaume-docquier/tools-ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Credits } from "shared/domain/players/Credits.ts"
import { ConstructionRules, type ConstructionError } from "shared/game-rules/buildings/ConstructionRules.ts"
import type { PlanetConstruction } from "./ConstructionEditor.tsx"

export type SurfaceBuilding = Pick<Building, "type"> & { state?: "Draft" | "Committed" }
export type PlanetConstructionPreview = {
  capacity: number
  committed: number
  orders: BuildStructureOrder[]
  validation: Result<Credits, ConstructionError> | undefined
  surface: Map<number, SurfaceBuilding>
}

export function planetConstructionPreview(
  planet: Planet,
  buildings: readonly Building[],
  construction: PlanetConstruction | undefined,
): PlanetConstructionPreview {
  const capacity = ConstructionRules.capacity(planet.id, buildings)
  const surface = new Map<number, SurfaceBuilding>(buildings.map((building) => [building.area, building]))
  if (construction === undefined) {
    return { capacity, committed: 0, orders: [], validation: undefined, surface }
  }
  const orders = construction.orders.flatMap((order) =>
    order.type === OrderType.BUILD_STRUCTURE && order.planetId === planet.id ? [order] : [],
  )
  for (const order of orders) {
    surface.set(order.area, { type: order.buildingType, state: "Committed" })
  }
  const validation = previewDraft(planet, buildings, construction, surface)
  return { capacity, committed: orders.length, orders, validation, surface }
}

function previewDraft(
  planet: Planet,
  buildings: readonly Building[],
  construction: PlanetConstruction,
  surface: Map<number, SurfaceBuilding>,
): Result<Credits, ConstructionError> | undefined {
  const { draft } = construction
  if (draft === undefined || draft.planetId !== planet.id) {
    return undefined
  }
  const validation = ConstructionRules.validate(draft, {
    playerId: construction.playerId,
    credits: construction.credits,
    planets: [planet],
    buildings,
    orders: construction.orders,
  })
  if (construction.canEdit && Result.isSuccess(validation)) {
    surface.set(draft.area, { type: draft.buildingType, state: "Draft" })
  }
  return validation
}
