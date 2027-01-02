import { and, eq } from "drizzle-orm"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
import type { TransferCargoOrderCancellationContext } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { getPlayerOrdersForTurn } from "#lib/db/orders/getOrders.ts"
import {
  getOrdersForUpdate,
  type GetOrdersForUpdateInput,
  type GetOrdersForUpdateResult,
  type OrdersForUpdate,
} from "#lib/db/orders/getOrdersForUpdate.ts"
import { ordersTable, resourcesTable, shipsTable } from "#lib/db/schema.ts"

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
    if (from.type === InventoryRefType.PLANET) {
      return { sourceShip: undefined, committedOrders }
    }

    const [sourceShip] = await tx
      .select({
        id: shipsTable.id,
        type: shipsTable.type,
        cargoCount: tx.$count(resourcesTable, and(eq(resourcesTable.gameId, gameId), eq(resourcesTable.shipId, from.shipId))),
      })
      .from(shipsTable)
      .where(and(eq(shipsTable.gameId, gameId), eq(shipsTable.id, from.shipId)))
    return { sourceShip, committedOrders }
  }
}
