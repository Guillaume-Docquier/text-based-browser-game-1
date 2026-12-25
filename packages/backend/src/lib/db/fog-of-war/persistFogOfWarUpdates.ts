import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, type SQL, sql } from "drizzle-orm"
import type { PgColumn } from "drizzle-orm/pg-core"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerFogOfWarUpdate } from "shared/fog-of-war/computeFogOfWarUpdates.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { playerPlanetObservationsTable, playersTable, playerStarObservationsTable } from "#lib/db/schema.ts"

// CONSTRAINT: Each planet observation binds 13 parameters. Keep even full-galaxy observations below the PostgreSQL bind limit.
const OBSERVATION_BATCH_SIZE = 1_000

export async function persistFogOfWarUpdates(
  tx: Transaction,
  gameId: GameId,
  fogOfWarUpdates: readonly PlayerFogOfWarUpdate[],
): Promise<void> {
  for (const { playerId, visibleShipIds } of fogOfWarUpdates) {
    const updated = await tx
      .update(playersTable)
      .set({ visibleShipIds: [...visibleShipIds] })
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
      .returning({ id: playersTable.playerId })
    Assert.isTrue(updated.length === 1)
  }

  const stars = fogOfWarUpdates.flatMap(({ playerId, starObservations }) => starObservations.map((star) => ({ gameId, playerId, ...star })))
  const planets = fogOfWarUpdates.flatMap(({ playerId, planetObservations }) =>
    planetObservations.map((planet) => ({ gameId, playerId, ...planet })),
  )
  for (const batch of batches(stars)) {
    const table = playerStarObservationsTable
    await tx
      .insert(table)
      .values(batch)
      .onConflictDoUpdate({
        target: [table.gameId, table.playerId, table.starId],
        set: {
          observedTurn: excluded(table.observedTurn),
          visibleAtObservation: excluded(table.visibleAtObservation),
          name: excluded(table.name),
          preset: excluded(table.preset),
        },
      })
  }

  for (const batch of batches(planets)) {
    const table = playerPlanetObservationsTable
    await tx
      .insert(table)
      .values(batch)
      .onConflictDoUpdate({
        target: [table.gameId, table.playerId, table.planetId],
        set: {
          observedTurn: excluded(table.observedTurn),
          visibleAtObservation: excluded(table.visibleAtObservation),
          name: excluded(table.name),
          preset: excluded(table.preset),
          ownerPlayerId: excluded(table.ownerPlayerId),
          biome: excluded(table.biome),
          area: excluded(table.area),
          metalProduction: excluded(table.metalProduction),
          metalDeposit: excluded(table.metalDeposit),
          buildings: excluded(table.buildings),
        },
      })
  }
}

function excluded(column: PgColumn): SQL {
  return sql`excluded.${sql.identifier(column.name)}`
}

function* batches<T>(rows: readonly T[]): Generator<T[]> {
  for (let index = 0; index < rows.length; index += OBSERVATION_BATCH_SIZE) {
    yield rows.slice(index, index + OBSERVATION_BATCH_SIZE)
  }
}
