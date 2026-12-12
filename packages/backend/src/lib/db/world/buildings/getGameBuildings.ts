import { and, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { BuildingSchema, type Building } from "shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { buildingsTable } from "#lib/db/schema.ts"

export async function getGameBuildings(gameId: GameId, tx: Transaction, planetId?: PlanetId): Promise<Building[]> {
  const rows = await tx
    .select()
    .from(buildingsTable)
    .where(and(eq(buildingsTable.gameId, gameId), planetId === undefined ? undefined : eq(buildingsTable.planetId, planetId)))
    .orderBy(buildingsTable.planetId, buildingsTable.area)
  return rows.map(({ details, ...columns }) => BuildingSchema.parse({ ...details, ...columns }))
}
