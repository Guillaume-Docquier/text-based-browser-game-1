import { and, eq, inArray } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Item, ItemId } from "shared/domain/world/Item.ts"
import type { ReleaseItem } from "shared/domain/world/ReleaseOrder.ts"
import type { LoadOrder, LoadShip } from "shared/domain/world/ships/LoadOrder.ts"
import { SHIP_TEMPLATES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { UnloadOrder, UnloadShip } from "shared/domain/world/ships/UnloadOrder.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { Transaction } from "./createDb.ts"
import { itemsTable, loadOrdersTable, unloadOrdersTable, shipsTable } from "./schema.ts"
export function projectItem(row: typeof itemsTable.$inferSelect): Item {
  const { id, type, originPlanetId, originSite, producedTurn, producerPlayerId } = row
  const delivery =
    row.deliveredTurn !== null && row.deliveringPlayerId !== null
      ? { delivery: { turn: row.deliveredTurn, playerId: row.deliveringPlayerId } }
      : {}
  return { ...delivery, id, type, mass: 1, originPlanetId, originSite, producedTurn, producerPlayerId }
}
export class CargoRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }
  public async cargo(gameId: GameId, ships: readonly ShipId[]): Promise<Map<ShipId, Item[]>> {
    const rows = await this.tx
      .select()
      .from(itemsTable)
      .where(and(eq(itemsTable.gameId, gameId), inArray(itemsTable.shipId, ships)))
      .orderBy(itemsTable.id)
    const grouped = new Map<ShipId, Item[]>()
    for (const row of rows) {
      if (row.shipId !== null) {
        const cargo = grouped.get(row.shipId) ?? []
        cargo.push(projectItem(row))
        grouped.set(row.shipId, cargo)
      }
    }
    return grouped
  }
  public async ships(gameId: GameId, ids: readonly ShipId[]): Promise<Array<LoadShip & UnloadShip>> {
    const t = shipsTable
    const ships = await this.tx
      .select({ id: t.id, type: t.type, ownerPlayerId: t.ownerPlayerId, planetId: t.planetId, starId: t.starId })
      .from(t)
      .where(and(eq(t.gameId, gameId), inArray(t.id, ids)))
    const cargo = await this.cargo(gameId, ids)
    return ships.map((ship) => ({
      ...ship,
      itemIds: (cargo.get(ship.id) ?? []).map((item) => item.id),
      freeSlots: SHIP_TEMPLATES[ship.type].cargoSize - (cargo.get(ship.id)?.length ?? 0),
    }))
  }
  public async unloads(gameId: GameId, turn: number, playerId?: PlayerId): Promise<Array<UnloadOrder & { playerId: PlayerId }>> {
    const t = unloadOrdersTable
    const rows = await this.tx
      .select()
      .from(t)
      .where(and(eq(t.gameId, gameId), eq(t.turn, turn), playerId === undefined ? undefined : eq(t.playerId, playerId)))
      .orderBy(t.shipId)
    return rows.map(({ id, playerId, shipId, planetId, itemIds, pile }) => ({
      id,
      playerId,
      shipId,
      itemIds,
      pile,
      destination: planetId === null ? { kind: "star", id: SUN_ID } : { kind: "planet", id: planetId },
    }))
  }
  public async orders(gameId: GameId, turn: number, playerId?: PlayerId): Promise<Array<LoadOrder & { playerId: PlayerId }>> {
    const t = loadOrdersTable
    return await this.tx
      .select({ id: t.id, shipId: t.shipId, playerId: t.playerId, planetId: t.planetId, items: t.items })
      .from(t)
      .where(and(eq(t.gameId, gameId), eq(t.turn, turn), playerId === undefined ? undefined : eq(t.playerId, playerId)))
      .orderBy(t.shipId)
  }
  public async items(gameId: GameId, ids: readonly ItemId[]): Promise<ReleaseItem[]> {
    const t = itemsTable
    return await this.tx
      .select({ id: t.id, planetId: t.planetId, pile: t.pile, producedTurn: t.producedTurn })
      .from(t)
      .where(and(eq(t.gameId, gameId), inArray(t.id, ids)))
  }
}
