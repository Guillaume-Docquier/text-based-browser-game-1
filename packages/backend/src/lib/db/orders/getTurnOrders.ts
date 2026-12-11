import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderSchema, type Order } from "shared/domain/orders/Order.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { ordersTable } from "#lib/db/schema.ts"

export async function getTurnOrders(
  { gameId, turn, playerId }: { gameId: GameId; turn: TurnNumber; playerId?: PlayerId },
  tx: Transaction,
): Promise<Order[]> {
  const rows = await tx
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.gameId, gameId),
        eq(ordersTable.turn, turn),
        playerId === undefined ? undefined : eq(ordersTable.playerId, playerId),
      ),
    )
    .orderBy(ordersTable.id)
  return rows.map(({ details, ...columns }) => OrderSchema.parse({ ...details, ...columns }))
}
