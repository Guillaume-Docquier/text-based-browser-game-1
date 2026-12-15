import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { type Order, OrderSchema } from "shared/domain/orders/Order.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { ordersTable } from "#lib/db/schema.ts"

export async function getOrdersForTurn(gameId: GameId, turn: TurnNumber, tx: Transaction): Promise<Order[]> {
  const orderRows = await tx
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.gameId, gameId), eq(ordersTable.turn, turn)))
    .orderBy(ordersTable.id)

  return toOrders(orderRows)
}

export async function getPlayerOrdersForTurn(gameId: GameId, turn: TurnNumber, playerId: PlayerId, tx: Transaction): Promise<Order[]> {
  const orderRows = await tx
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.gameId, gameId), eq(ordersTable.turn, turn), eq(ordersTable.playerId, playerId)))
    .orderBy(ordersTable.id)

  return toOrders(orderRows)
}

function toOrders(orderRows: Array<typeof ordersTable.$inferSelect>): Order[] {
  return orderRows.map(({ details, ...columns }) => OrderSchema.parse({ ...details, ...columns }))
}
