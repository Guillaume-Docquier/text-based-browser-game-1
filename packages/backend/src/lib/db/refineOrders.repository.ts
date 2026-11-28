import { and, eq, inArray } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { RefineOrder, Refinement } from "shared/domain/world/buildings/RefineOrder.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import { CargoRepository, projectItem } from "./cargo.repository.ts"
import type { Transaction } from "./createDb.ts"
import { refineOrdersTable, itemsTable, buildingsTable } from "./schema.ts"
export class RefineOrdersRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }
  public async read(gameId: GameId, turn: number, playerId?: PlayerId): Promise<Array<RefineOrder & Refinement>> {
    const t = refineOrdersTable
    return await this.tx
      .select({ id: t.id, refineryId: t.refineryId, playerId: t.playerId, planetId: t.planetId, pile: t.pile, itemIds: t.itemIds })
      .from(t)
      .where(and(eq(t.gameId, gameId), eq(t.turn, turn), playerId === undefined ? undefined : eq(t.playerId, playerId)))
      .orderBy(t.refineryId)
  }
  public async snapshot(gameId: GameId, turn: number): Promise<TurnState["refining"]> {
    const orders = await this.read(gameId, turn)
    if (orders.length === 0) {
      return []
    }
    const items = await this.tx
      .select()
      .from(itemsTable)
      .where(
        and(
          eq(itemsTable.gameId, gameId),
          inArray(
            itemsTable.id,
            orders.flatMap((o) => o.itemIds),
          ),
        ),
      )
    const histories = await new CargoRepository(this.tx).histories(
      gameId,
      items.map((i) => i.id),
    )
    const inputs = new Map(
      items.map((row) => [row.id, { ...projectItem(row, histories.get(row.id) ?? []), planetId: row.planetId, pile: row.pile }]),
    )
    const buildings = await this.tx
      .select()
      .from(buildingsTable)
      .where(
        and(
          eq(buildingsTable.gameId, gameId),
          inArray(
            buildingsTable.id,
            orders.map((o) => o.refineryId),
          ),
        ),
      )
    return orders.map((order) => ({
      order,
      refinery: buildings.find((b) => b.id === order.refineryId),
      inputs: order.itemIds.flatMap((id) => inputs.get(id) ?? []),
    }))
  }
}
