import { Assert, NotImplementedError } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import { RemoveShipEffect } from "#shared/turn-resolution/effects/variants/RemoveShipEffect.ts"
import { SetPlanetOwnerEffect } from "#shared/turn-resolution/effects/variants/SetPlanetOwnerEffect.ts"
import { SpendCreditsEffect } from "#shared/turn-resolution/effects/variants/SpendCreditsEffect.ts"
import { ContestId } from "#shared/turn-resolution/ids/ContestId.ts"
import type { ContestEntry } from "#shared/turn-resolution/models/ContestEntry.ts"
import type { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"

type OrderExecutionPlan = {
  effects: Effect[]
  contestEntries: ContestEntry[]
}

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
export function orderToExecutionPlan(order: Order, state: IndexedGameState): OrderExecutionPlan {
  switch (order.type) {
    case OrderType.BUILD_SHIP:
      return paidOrderPlan(order, BuildShipEffect.create({ ...order, sourceRef: order.id }))
    case OrderType.BUILD_STRUCTURE:
      return paidOrderPlan(order, BuildStructureEffect.create({ ...order, sourceRef: order.id }))
    case OrderType.MOVE_SHIP: {
      const ship = state.ships.get(order.shipId)
      Assert.isDefined(ship)
      return paidOrderPlan(order, MoveShipEffect.create({ ...order, sourceRef: order.id, speed: ShipRules.shipSpeed(ship) }))
    }
    case OrderType.CLAIM_PLANET:
      return { effects: [], contestEntries: [claimPlanetEntry(order, state)] }
    case OrderType.LOAD_CARGO:
    case OrderType.UNLOAD_CARGO:
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
  }
}

function paidOrderPlan(order: Order, effect: Effect): OrderExecutionPlan {
  return {
    effects: [SpendCreditsEffect.create({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }), effect],
    contestEntries: [],
  }
}

function claimPlanetEntry(order: OrderOfType<typeof OrderType.CLAIM_PLANET>, state: IndexedGameState): ContestEntry {
  const ship = state.ships.get(order.shipId)
  Assert.isDefined(ship)
  Assert.isTrue(ShipRules.canClaimPlanet(ship))

  const { planetId } = ship.navigation.at
  const sourceRef = order.id
  return {
    contestId: ContestId.claimPlanet(planetId),
    winningEffects: [
      SetPlanetOwnerEffect.create({ sourceRef, planetId, playerId: order.playerId }),
      BuildStructureEffect.create({ sourceRef, planetId, area: AreaNumber.create(1), buildingType: BuildingType.COMMAND_CENTER }),
      RemoveShipEffect.create({ sourceRef, shipId: order.shipId }),
    ],
  }
}
