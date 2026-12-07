import { branded } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { InventoryOrder } from "shared/domain/orders/inventoryRules.ts"
import type { AcceptedOrder, OrderId } from "shared/domain/orders/Order.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import { CargoRepository } from "./cargo.repository.ts"
import type { Transaction } from "./createDb.ts"
import { RefineOrdersRepository } from "./refineOrders.repository.ts"
import { ReleaseOrdersRepository } from "./releaseOrders.repository.ts"
import { buildingsTable, shipsTable } from "./schema.ts"

export async function readLogistics(
  tx: Transaction,
  target: { gameId: GameId; turn: number; playerId?: PlayerId },
  draft?: InventoryOrder,
): Promise<TurnState["logistics"]> {
  const { gameId, turn, playerId } = target
  const cargo = new CargoRepository(tx)
  const loads = await cargo.orders(gameId, turn, playerId)
  const unloads = await cargo.unloads(gameId, turn, playerId)
  const releases = await new ReleaseOrdersRepository(tx).read(target)
  const refinements = await new RefineOrdersRepository(tx).read(gameId, turn, playerId)
  function accepted(row: { id: string; playerId: PlayerId }, payload: InventoryOrder): AcceptedOrder & { payload: InventoryOrder } {
    return { gameId, turn, id: branded<OrderId>(row.id), playerId: row.playerId, payload }
  }
  const orders = [
    ...loads.map((row) => accepted(row, { type: "load", shipId: row.shipId, itemIds: row.itemIds })),
    ...unloads.map((row) => accepted(row, { type: "unload", shipId: row.shipId, itemIds: row.itemIds, output: row.output })),
    ...releases.map((row) => accepted(row, { type: "release", planetId: row.planetId, itemIds: row.itemIds })),
    ...refinements.map((row) => accepted(row, { type: "refining", buildingId: row.refineryId, itemIds: row.itemIds, output: row.output })),
  ]
  const payloads = orders.map((order) => order.payload)
  if (draft !== undefined) {
    payloads.push(draft)
  }
  const shipIds = payloads.flatMap((order) => ("shipId" in order ? [order.shipId] : []))
  const buildingIds = payloads.flatMap((order) => (order.type === "refining" ? [order.buildingId] : []))
  const ships = await tx
    .select()
    .from(shipsTable)
    .where(and(eq(shipsTable.gameId, gameId), inArray(shipsTable.id, shipIds)))
  const buildings = await tx
    .select()
    .from(buildingsTable)
    .where(and(eq(buildingsTable.gameId, gameId), inArray(buildingsTable.id, buildingIds)))
  const items = await cargo.inventory(
    gameId,
    payloads.flatMap((order) => order.itemIds),
    shipIds,
  )
  return { ships, buildings, items, orders }
}
