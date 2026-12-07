import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { Item, ItemId } from "shared/domain/world/Item.ts"
import type { ShipId } from "shared/domain/world/ships/Ship.ts"
import type { LocatedItem, ItemLocation } from "shared/domain/world/warehouse.ts"
import type { Transaction } from "./createDb.ts"
import { itemHaulLegsTable, itemsTable } from "./schema.ts"
export function projectItem(row: typeof itemsTable.$inferSelect, haulHistory: Item["haulHistory"]): LocatedItem {
  const { id, type, originPlanetId, originSite, producedTurn, producerPlayerId } = row
  const delivery =
    row.deliveredTurn !== null && row.deliveringPlayerId !== null
      ? { delivery: { turn: row.deliveredTurn, playerId: row.deliveringPlayerId } }
      : {}
  const location: ItemLocation =
    row.planetId !== null
      ? { kind: "warehouse", planetId: row.planetId }
      : row.shipId !== null
        ? { kind: "cargo", shipId: row.shipId }
        : { kind: "sun" }
  const base = {
    ownerPlayerId: row.ownerPlayerId,
    location,
    ...delivery,
    haulHistory,
    id,
    mass: 1 as const,
    originPlanetId,
    originSite,
    producedTurn,
  }
  if (type === "METAL") {
    return { ...base, type, producerPlayerId }
  }
  Assert.isTrue(row.components !== null)
  return { ...base, type, refinerPlayerId: producerPlayerId, components: row.components }
}
export class CargoRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }
  public async histories(gameId: GameId, ids: readonly ItemId[]): Promise<Map<ItemId, Item["haulHistory"]>> {
    const t = itemHaulLegsTable
    const histories = new Map<ItemId, Item["haulHistory"]>()
    for (let i = 0; i < ids.length; i += 1000) {
      const rows = await this.tx
        .select({ itemId: t.itemId, turn: t.turn, playerId: t.playerId, distance: t.distance })
        .from(t)
        .where(and(eq(t.gameId, gameId), inArray(t.itemId, ids.slice(i, i + 1000))))
        .orderBy(t.itemId, t.turn)
      for (const { itemId, ...leg } of rows) {
        const legs = histories.get(itemId) ?? []
        legs.push(leg)
        histories.set(itemId, legs)
      }
    }
    return histories
  }
  public async cargo(gameId: GameId, ships: readonly ShipId[]): Promise<Map<ShipId, LocatedItem[]>> {
    const rows = await this.tx
      .select()
      .from(itemsTable)
      .where(and(eq(itemsTable.gameId, gameId), inArray(itemsTable.shipId, ships)))
      .orderBy(itemsTable.id)
    const histories = await this.histories(
      gameId,
      rows.map((row) => row.id),
    )
    const grouped = new Map<ShipId, LocatedItem[]>()
    for (const row of rows) {
      if (row.shipId !== null) {
        const cargo = grouped.get(row.shipId) ?? []
        cargo.push(projectItem(row, histories.get(row.id) ?? []))
        grouped.set(row.shipId, cargo)
      }
    }
    return grouped
  }
}
