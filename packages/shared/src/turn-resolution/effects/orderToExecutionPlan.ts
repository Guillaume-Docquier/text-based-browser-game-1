import { Assert, NotImplementedError } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import type { Effect } from "#shared/turn-resolution/effects/Effect.ts"
import { BuildShipEffect } from "#shared/turn-resolution/effects/variants/BuildShipEffect.ts"
import { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import { CreditTransactionEffect } from "#shared/turn-resolution/effects/variants/CreditTransactionEffect.ts"
import { MoveShipEffect } from "#shared/turn-resolution/effects/variants/MoveShipEffect.ts"
import { RemoveShipEffect } from "#shared/turn-resolution/effects/variants/RemoveShipEffect.ts"
import { SetPlanetOwnerEffect } from "#shared/turn-resolution/effects/variants/SetPlanetOwnerEffect.ts"
import { ContestId } from "#shared/turn-resolution/ids/ContestId.ts"
import type { ContestEntry } from "#shared/turn-resolution/models/ContestEntry.ts"
import type { IndexedGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"
import { TransferResourceEffect } from "./variants/TransferResourceEffect.ts"

type OrderExecutionPlan = {
  effects: Effect[]
  contestEntries: ContestEntry[]
}

// CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
export function orderToExecutionPlan(order: Order, state: IndexedGameState): OrderExecutionPlan {
  switch (order.type) {
    case OrderType.BUILD_SHIP:
      return buildShipPlan(order)
    case OrderType.BUILD_STRUCTURE:
      return buildStructurePlan(order)
    case OrderType.MOVE_SHIP:
      return moveShipPlan(order)
    case OrderType.CLAIM_PLANET:
      return claimPlanetPlan(order, state)
    case OrderType.TRANSFER_CARGO:
      return transferCargoPlan(order)
    case OrderType.DONATE_RESOURCE:
    case OrderType.REFINE_RESOURCES:
      throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
  }
}

function buildShipPlan(order: OrderOfType<typeof OrderType.BUILD_SHIP>): OrderExecutionPlan {
  return {
    effects: [
      CreditTransactionEffect.debit({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
      BuildShipEffect.create({ ...order, sourceRef: order.id }),
    ],
    contestEntries: [],
  }
}

function buildStructurePlan(order: OrderOfType<typeof OrderType.BUILD_STRUCTURE>): OrderExecutionPlan {
  return {
    effects: [
      CreditTransactionEffect.debit({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
      BuildStructureEffect.create({ ...order, sourceRef: order.id }),
    ],
    contestEntries: [],
  }
}

function moveShipPlan(order: OrderOfType<typeof OrderType.MOVE_SHIP>): OrderExecutionPlan {
  return {
    effects: [
      CreditTransactionEffect.debit({ sourceRef: order.id, playerId: order.playerId, credits: order.cost }),
      MoveShipEffect.create({ ...order, sourceRef: order.id }),
    ],
    contestEntries: [],
  }
}

function transferCargoPlan(order: OrderOfType<typeof OrderType.TRANSFER_CARGO>): OrderExecutionPlan {
  return {
    effects: order.resourceIds.map((resourceId) => TransferResourceEffect.create({ sourceRef: order.id, resourceId, to: order.to })),
    contestEntries: [],
  }
}

function claimPlanetPlan(order: OrderOfType<typeof OrderType.CLAIM_PLANET>, state: IndexedGameState): OrderExecutionPlan {
  const ship = state.ships.get(order.shipId)
  Assert.isDefined(ship)
  Assert.isTrue(NavigationState.isStationed(ship.navigation))
  Assert.isTrue(BodyRef.isPlanet(ship.navigation.at))

  const planetId = ship.navigation.at.planetId
  const sourceRef = order.id
  const from = InventoryRef.ship({ shipId: ship.id })
  const cargo = state.inventory.contents(from)

  return {
    effects: [],
    contestEntries: [
      {
        contestId: ContestId.claimPlanet(planetId),
        winningEffects: [
          SetPlanetOwnerEffect.create({ sourceRef, planetId, playerId: order.playerId }),
          BuildStructureEffect.create({ sourceRef, planetId, area: AreaNumber.create(1), buildingType: BuildingType.COMMAND_CENTER }),
          ...cargo.map((resource) =>
            TransferResourceEffect.create({ sourceRef, resourceId: resource.id, to: InventoryRef.planet({ planetId }) }),
          ),
          RemoveShipEffect.create({ sourceRef, shipId: order.shipId }),
        ],
      },
    ],
  }
}
