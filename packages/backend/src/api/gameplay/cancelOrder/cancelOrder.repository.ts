import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq } from "drizzle-orm"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
import type { TransferCargoOrderCancellationContext } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import { PlanetRules } from "shared/game-rules/planets/PlanetRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { getPlayerOrdersForTurn } from "#lib/db/orders/getOrders.ts"
import {
  getOrdersForUpdate,
  type GetOrdersForUpdateInput,
  type GetOrdersForUpdateResult,
  type OrdersForUpdate,
} from "#lib/db/orders/getOrdersForUpdate.ts"
import { ordersTable } from "#lib/db/schema.ts"
import { getGameResources } from "#lib/db/world/resources/gameResources.ts"
import { getShipById } from "#lib/db/world/ships/gameShips.ts"

export class CancelOrderRepository {
  private readonly clock: Clock

  public constructor({ clock }: { clock: Clock }) {
    this.clock = clock
  }

  public async getOrdersForUpdate(input: GetOrdersForUpdateInput, tx: Transaction): Promise<GetOrdersForUpdateResult> {
    return await getOrdersForUpdate(input, this.clock, tx)
  }

  public async getCommittedOrders({ gameId, turn, playerId }: OrdersForUpdate, tx: Transaction): Promise<Order[]> {
    return await getPlayerOrdersForTurn(gameId, turn, playerId, tx)
  }

  public async cancelOrder({ context, orderId }: { context: OrdersForUpdate; orderId: OrderId }, tx: Transaction): Promise<void> {
    await tx
      .delete(ordersTable)
      .where(
        and(
          eq(ordersTable.gameId, context.gameId),
          eq(ordersTable.id, orderId),
          eq(ordersTable.turn, context.turn),
          eq(ordersTable.playerId, context.playerId),
        ),
      )
  }

  public async getTransferCargoOrderCancellationContext(
    { gameId, from }: OrderOfType<typeof OrderType.TRANSFER_CARGO>,
    committedOrders: Order[],
    tx: Transaction,
  ): Promise<TransferCargoOrderCancellationContext> {
    switch (from.type) {
      case InventoryRefType.PLANET:
        return {
          sourceCapacity: PlanetRules.cargoSlots,
          inventory: await getGameResources(gameId, tx, { planetIds: [from.planetId], shipIds: [] }),
          committedOrders,
        }
      case InventoryRefType.SHIP: {
        const ship = await getShipById(gameId, from.shipId, tx)
        Assert.isDefined(ship)
        return {
          sourceCapacity: ShipTraits[ship.type].cargoSlots,
          inventory: await getGameResources(gameId, tx, { planetIds: [], shipIds: [ship.id] }),
          committedOrders,
        }
      }
    }
  }
}
