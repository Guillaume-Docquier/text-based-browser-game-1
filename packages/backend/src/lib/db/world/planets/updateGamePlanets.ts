import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, sql } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlanetDelta } from "shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { planetsTable } from "#lib/db/schema.ts"

export async function updateGamePlanets(gameId: GameId, deltas: Iterable<PlanetDelta>, tx: Transaction): Promise<void> {
  const rows = Array.from(deltas, ({ id, ownerPlayerId }) => sql`(${id}::text, ${ownerPlayerId ?? null}::uuid)`)
  if (rows.length === 0) {
    return
  }

  const updated = await tx
    .update(planetsTable)
    .set({ ownerPlayerId: sql`coalesce(changes.owner_player_id, ${planetsTable.ownerPlayerId})` })
    .from(sql`(values ${sql.join(rows, sql`, `)}) as changes(planet_id, owner_player_id)`)
    .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, sql`changes.planet_id`)))
    .returning({ id: planetsTable.id })
  Assert.isTrue(updated.length === rows.length)
}
