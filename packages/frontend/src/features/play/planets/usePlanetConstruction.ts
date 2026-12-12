import type { Building, OrdersForTurn, Planet, PlayerView } from "@api-types"
import { useEffect, useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import {
  canSubmitBuildOrder,
  committedBuildCost,
  constructionCapacity,
  planetBuildOrders,
} from "shared/game-rules/buildings/construction.ts"
import type { ConstructionActions } from "../actions/useConstructionActions.ts"
import type { SurfaceBuilding } from "./SurfaceGrid.tsx"

export type PlanetConstruction = ConstructionActions & {
  orders: OrdersForTurn["orders"]
  player: PlayerView["player"]
  editable: boolean
  onDraftCost: (cost: number) => void
}

// oxlint-disable-next-line typescript/explicit-function-return-type -- The planet view consumes the inferred editor state.
export function usePlanetConstruction(
  planet: Planet,
  buildings: readonly Building[],
  construction: PlanetConstruction | undefined,
  pinned: number | undefined,
) {
  const [selected, select] = useState<BuildingType | null>(null)
  const committed = planetBuildOrders(construction?.orders ?? [], planet.id)
  const capacity = constructionCapacity(buildings)
  const full = committed.length >= capacity
  const availableCredits = construction === undefined ? 0 : construction.player.credits - committedBuildCost(construction.orders)
  const affordable = selected === null || BuildingTraits[selected].baseCost <= availableCredits
  const draft = getDraft(planet, buildings, construction, { type: selected, area: pinned })
  useDraftCost(draft, construction?.onDraftCost)
  const surface = surfaceBuildings(buildings, committed, draft)
  function submit(): void {
    if (draft !== undefined && construction !== undefined) {
      construction.submit(draft, () => {
        select(null)
      })
    }
  }
  return { selected, select, submit, surface, committed, capacity, full, affordable }
}

function getDraft(
  planet: Planet,
  buildings: readonly Building[],
  construction: PlanetConstruction | undefined,
  { type, area }: { type: BuildingType | null; area: number | undefined },
): BuildStructureOrderDetails | undefined {
  if (construction?.editable !== true || type === null || area === undefined) {
    return undefined
  }
  const order = { type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area: AreaNumber.create(area), buildingType: type }
  const site = { planet, buildings, orders: construction.orders, playerId: construction.player.id, credits: construction.player.credits }
  return canSubmitBuildOrder(order, site) ? order : undefined
}

function surfaceBuildings(
  buildings: readonly Building[],
  orders: readonly BuildStructureOrderDetails[],
  draft: BuildStructureOrderDetails | undefined,
): Map<number, SurfaceBuilding> {
  const surface = new Map<number, SurfaceBuilding>(buildings.map((building) => [building.area, building]))
  for (const order of orders) {
    surface.set(order.area, { type: order.buildingType, state: "committed" })
  }
  if (draft !== undefined) {
    surface.set(draft.area, { type: draft.buildingType, state: "draft" })
  }
  return surface
}

function useDraftCost(draft: BuildStructureOrderDetails | undefined, onDraftCost: PlanetConstruction["onDraftCost"] | undefined): void {
  const cost = draft === undefined ? 0 : BuildingTraits[draft.buildingType].baseCost
  useEffect(() => {
    onDraftCost?.(cost)
    return (): void => {
      onDraftCost?.(0)
    }
  }, [cost, onDraftCost])
}
