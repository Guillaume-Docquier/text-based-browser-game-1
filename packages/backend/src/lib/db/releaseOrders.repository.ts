import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { Transaction } from "./createDb.ts"
import { releaseOrderItemsTable, releaseOrdersTable } from "./schema.ts"
export class ReleaseOrdersRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }
  public async read(target: {
    gameId: GameId
    turn: number
    playerId?: PlayerId
  }): Promise<Array<Omit<typeof releaseOrdersTable.$inferSelect, "gameId" | "turn"> & { itemIds: ItemId[] }>> {
    const orders = releaseOrdersTable
    const lines = releaseOrderItemsTable
    const rows = await this.tx
      .select({ id: orders.id, planetId: orders.planetId, playerId: orders.playerId, itemId: lines.itemId })
      .from(orders)
      .innerJoin(lines, and(eq(lines.gameId, orders.gameId), eq(lines.turn, orders.turn), eq(lines.orderId, orders.id)))
      .where(
        and(
          eq(orders.gameId, target.gameId),
          eq(orders.turn, target.turn),
          target.playerId === undefined ? undefined : eq(orders.playerId, target.playerId),
        ),
      )
      .orderBy(orders.id, lines.itemId)
    return Array.from(Map.groupBy(rows, (row) => row.id).values(), (group) => {
      const [header] = group
      Assert.isDefined(header)
      const { id, planetId, playerId } = header
      return { id, planetId, playerId, itemIds: group.map((row) => row.itemId) }
    })
  }
}
