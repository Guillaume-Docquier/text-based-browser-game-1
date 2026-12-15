import type { Building, Planet } from "@api-types"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { constructionCapacity } from "shared/game-rules/buildings/constructionCapacity.ts"
import { useOrderDraft } from "../../orders/OrderDraftContext.tsx"
import { usePlayGameContext } from "../../PlayContext.tsx"
import type { PlanetHexContent } from "../PlanetHex.tsx"

export type Construction = {
  contents: ReadonlyMap<number, PlanetHexContent>
  builds: ReadonlyMap<number, OrderOfType<typeof OrderType.BUILD_STRUCTURE>>
  capacity: number
  used: number | undefined
}

export function usePlanetConstruction(planet: Planet, buildings: readonly Building[]): Construction {
  const { committedOrders, playerView } = usePlayGameContext()
  const draft = useOrderDraft()
  const builds = buildsOnPlanet(planet, committedOrders ?? [])
  const used = planet.ownerPlayerId === playerView.player.id && committedOrders !== undefined ? builds.size : undefined
  return { contents: surfaceContents(planet, buildings, builds, draft?.details), builds, capacity: constructionCapacity(buildings), used }
}

function surfaceContents(
  planet: Planet,
  buildings: readonly Building[],
  builds: Construction["builds"],
  details: OrderDetails | undefined,
): Construction["contents"] {
  const contents = new Map<number, PlanetHexContent>()
  for (const building of buildings) {
    contents.set(building.area, { state: "built", buildingType: building.type })
  }
  for (const order of builds.values()) {
    contents.set(order.area, { state: "committed", buildingType: order.buildingType })
  }
  if (details?.type === OrderType.BUILD_STRUCTURE && details.planetId === planet.id && !contents.has(details.area)) {
    contents.set(details.area, { state: "draft", buildingType: details.buildingType })
  }
  return contents
}

function buildsOnPlanet(planet: Planet, orders: readonly Order[]): Construction["builds"] {
  const builds = new Map<number, OrderOfType<typeof OrderType.BUILD_STRUCTURE>>()
  for (const order of orders) {
    if (order.type === OrderType.BUILD_STRUCTURE && order.planetId === planet.id) {
      builds.set(order.area, order)
    }
  }
  return builds
}
