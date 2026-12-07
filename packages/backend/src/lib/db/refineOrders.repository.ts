import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "./createDb.ts"
import { refineOrdersTable } from "./schema.ts"
export class RefineOrdersRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }
  public async read(
    gameId: GameId,
    turn: number,
    playerId?: PlayerId,
  ): Promise<Array<Omit<typeof refineOrdersTable.$inferSelect, "gameId" | "turn">>> {
    const t = refineOrdersTable
    return await this.tx
      .select({ id: t.id, refineryId: t.refineryId, playerId: t.playerId, planetId: t.planetId, output: t.output, itemIds: t.itemIds })
      .from(t)
      .where(and(eq(t.gameId, gameId), eq(t.turn, turn), playerId === undefined ? undefined : eq(t.playerId, playerId)))
      .orderBy(t.refineryId)
  }
}
