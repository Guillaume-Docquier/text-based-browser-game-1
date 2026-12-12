import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { ConstructionOrder } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderSchema } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { isBuildOrder } from "shared/game-rules/buildings/buildOrderRules.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { ordersTable } from "#lib/db/schema.ts"

export function isCommittedOrder(order: typeof ordersTable.$inferSelect): boolean {
  // CONSTRAINT: Construction orders persisted before validation was added were never eligible for resolution.
  return order.type !== OrderType.BUILD_STRUCTURE || order.details.constructionValidated === true
}

export async function getConstructionOrders(
  { gameId, turn, playerId }: { gameId: GameId; turn: TurnNumber; playerId?: PlayerId },
  tx: Transaction,
): Promise<ConstructionOrder[]> {
  const rows = await tx
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.gameId, gameId),
        eq(ordersTable.turn, turn),
        eq(ordersTable.type, OrderType.BUILD_STRUCTURE),
        playerId === undefined ? undefined : eq(ordersTable.playerId, playerId),
      ),
    )
    .orderBy(ordersTable.id)

  return rows
    .filter(isCommittedOrder)
    .map(({ details, ...columns }) => OrderSchema.parse({ ...details, ...columns }))
    .filter(isBuildOrder)
}
