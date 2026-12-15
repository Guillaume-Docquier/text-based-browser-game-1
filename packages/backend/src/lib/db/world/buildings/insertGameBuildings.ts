import type { GameId } from "shared/domain/games/GameId.ts"
import type { Building } from "shared/domain/world/buildings/Building.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { buildingsTable } from "#lib/db/schema.ts"

export async function insertGameBuildings(gameId: GameId, buildings: readonly Building[], tx: Transaction): Promise<void> {
  if (buildings.length === 0) {
    return
  }

  await tx
    .insert(buildingsTable)
    .values(buildings.map(({ id, planetId, area, type, ...details }) => ({ gameId, id, planetId, area, type, details })))
}
