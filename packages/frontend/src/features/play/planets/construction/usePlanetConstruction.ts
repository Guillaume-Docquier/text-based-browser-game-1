import type { BuildingView, PlanetView } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { constructionCapacity } from "shared/game-rules/buildings/constructionCapacity.ts"
import { useOrderDraft } from "../../orders/OrderPreviewContext.tsx"
import { usePlayGameContext } from "../../PlayContext.tsx"
import type { PlanetHexContent, ShipBuild } from "../PlanetHex.tsx"

export type Construction = {
  contents: ReadonlyMap<number, PlanetHexContent>
  builds: ReadonlyMap<number, OrderOfType<typeof OrderType.BUILD_STRUCTURE>>
  ownsPlanet: boolean
  capacity: number
  used: number | undefined
}

type BuildOrders = {
  structures: Construction["builds"]
  shipsByShipyard: ReadonlyMap<BuildingId, ShipBuild>
}

export function usePlanetConstruction(planet: PlanetView, buildings: readonly BuildingView[]): Construction {
  const { committedOrders, worldView } = usePlayGameContext()
  const draft = useOrderDraft()
  const ownsPlanet = planet.state === ObservationState.VISIBLE && planet.ownerPlayerId === worldView.player.id
  const details = ownsPlanet ? draft?.details : undefined
  const orders = indexBuildOrders(planet, ownsPlanet ? (committedOrders ?? []) : [], details)
  const builds = orders.structures
  const used = ownsPlanet && committedOrders !== undefined ? builds.size : undefined
  return {
    contents: surfaceContents(planet, buildings, orders, details),
    builds,
    capacity: constructionCapacity(buildings),
    used,
    ownsPlanet,
  }
}

function surfaceContents(
  planet: PlanetView,
  buildings: readonly BuildingView[],
  { structures, shipsByShipyard }: BuildOrders,
  details: OrderDetails | undefined,
): Construction["contents"] {
  const contents = new Map<number, PlanetHexContent>()
  for (const building of buildings) {
    contents.set(building.area, { type: "building", buildingType: building.type, shipBuild: shipsByShipyard.get(building.id) })
  }
  for (const order of structures.values()) {
    contents.set(order.area, { type: "construction", state: "committed", buildingType: order.buildingType })
  }
  if (details?.type === OrderType.BUILD_STRUCTURE && details.planetId === planet.id && !contents.has(details.area)) {
    contents.set(details.area, { type: "construction", state: "draft", buildingType: details.buildingType })
  }
  return contents
}

function indexBuildOrders(planet: PlanetView, orders: readonly Order[], draft: OrderDetails | undefined): BuildOrders {
  const structures = new Map<number, OrderOfType<typeof OrderType.BUILD_STRUCTURE>>()
  const shipsByShipyard = new Map<BuildingId, ShipBuild>()
  if (draft?.type === OrderType.BUILD_SHIP) {
    shipsByShipyard.set(draft.shipyardId, { state: "draft", shipType: draft.shipType })
  }
  for (const order of orders) {
    if (order.type === OrderType.BUILD_STRUCTURE && order.planetId === planet.id) {
      structures.set(order.area, order)
    }
    if (order.type === OrderType.BUILD_SHIP) {
      shipsByShipyard.set(order.shipyardId, { state: "committed", shipType: order.shipType })
    }
  }
  return { structures, shipsByShipyard }
}
