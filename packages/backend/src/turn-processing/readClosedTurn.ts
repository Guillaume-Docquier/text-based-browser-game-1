import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray, sql } from "drizzle-orm"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { OrdersRepository } from "#lib/db/orders.repository.ts"
import { readOrderWorld } from "#lib/db/orderWorld.repository.ts"
import { buildingsTable, playersTable } from "#lib/db/schema.ts"
import type { TurnForProcessing } from "./turns.repository.ts"

export async function readClosedTurn({ gameId, turn }: TurnForProcessing, swarmTarget: number, tx: Transaction): Promise<TurnState> {
  const orders = await new OrdersRepository(tx).read({ gameId, turn })
  const world = await readOrderWorld(tx, gameId)
  const players = await tx
    .select({ id: playersTable.playerId, balance: sql<string | null>`${playersTable.creditBalance}::text` })
    .from(playersTable)
    .where(eq(playersTable.gameId, gameId))
    .orderBy(playersTable.playerId)
  const mineTypes = Object.values(BuildingType).filter((type) => BUILDING_DEFINITIONS[type].extractsMetal)
  const mines = await tx
    .select({ mineId: buildingsTable.id, output: buildingsTable.mineOutput })
    .from(buildingsTable)
    .where(and(eq(buildingsTable.gameId, gameId), inArray(buildingsTable.type, mineTypes)))
    .orderBy(buildingsTable.id)
  return {
    gameId,
    turn,
    swarmTarget,
    ...world,
    players: players.map(({ id, balance }) => {
      Assert.isTrue(balance !== null)
      return { id, balance }
    }),
    orders,
    settings: { mineOutputs: mines.map(({ mineId, output }) => ({ mineId, output: output ?? "owner" })) },
  }
}
