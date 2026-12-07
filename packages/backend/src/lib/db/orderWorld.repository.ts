import { and, eq, inArray, isNull, or } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { OrderFacts } from "shared/domain/orders/orderRules.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { TravelBody } from "shared/domain/world/ships/travel.ts"
import { inCurrentVision, scanSources } from "shared/domain/world/vision.ts"
import { CargoRepository, projectItem } from "./cargo.repository.ts"
import type { Transaction } from "./createDb.ts"
import { PlanetObservationsRepository } from "./planetObservations.repository.ts"
import { itemsTable, type planetsTable } from "./schema.ts"

function travelBody(kind: TravelBody["kind"], { id, name, coordinates, x, y }: Omit<TravelBody, "kind">): TravelBody {
  return { kind, id, name, coordinates, x, y }
}

export async function readOrderWorld(
  tx: Transaction,
  gameId: GameId,
  playerId?: PlayerId,
): Promise<Pick<OrderFacts, "buildings" | "ships" | "items" | "bodies"> & { planets: ReadonlyArray<typeof planetsTable.$inferSelect> }> {
  const world = await new PlanetObservationsRepository(tx).readWorld(gameId)
  const sources = playerId === undefined ? undefined : scanSources(playerId, world.planets, world.ships)
  const planets = sources === undefined ? world.planets : world.planets.filter((planet) => inCurrentVision(planet, sources))
  const ships = playerId === undefined ? world.ships : world.ships.filter((ship) => ship.ownerPlayerId === playerId)
  const t = itemsTable
  const rows = await tx
    .select()
    .from(t)
    .where(
      and(
        eq(t.gameId, gameId),
        playerId === undefined
          ? isNull(t.starId)
          : or(
              inArray(
                t.planetId,
                planets.map((planet) => planet.id),
              ),
              inArray(
                t.shipId,
                ships.map((ship) => ship.id),
              ),
            ),
      ),
    )
    .orderBy(t.id)
  const histories = await new CargoRepository(tx).histories(
    gameId,
    rows.map((row) => row.id),
  )
  return {
    planets,
    buildings: planets.flatMap((planet) => world.buildingsByPlanet.get(planet.id) ?? []),
    ships,
    items: rows.map((row) => projectItem(row, histories.get(row.id) ?? [])),
    bodies: [...world.stars.map((star) => travelBody("star", star)), ...world.planets.map((planet) => travelBody("planet", planet))],
  }
}
