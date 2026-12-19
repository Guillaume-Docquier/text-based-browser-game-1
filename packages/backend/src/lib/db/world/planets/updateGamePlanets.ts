import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlanetDelta } from "shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { planetsTable } from "#lib/db/schema.ts"

export async function updateGamePlanets(gameId: GameId, deltas: Iterable<PlanetDelta>, tx: Transaction): Promise<void> {
  for (const { id, ...changes } of deltas) {
    const updated = await tx
      .update(planetsTable)
      .set(changes)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, id)))
      .returning({ id: planetsTable.id })
    Assert.isTrue(updated.length === 1)
  }
}
