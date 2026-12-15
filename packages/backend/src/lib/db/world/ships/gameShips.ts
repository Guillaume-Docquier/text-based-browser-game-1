import { Assert } from "@guillaume-docquier/tools-ts"
import { eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { shipsTable } from "#lib/db/schema.ts"

export async function insertGameShips(gameId: GameId, ships: readonly Ship[], tx: Transaction): Promise<void> {
  if (ships.length === 0) {
    return
  }

  await tx.insert(shipsTable).values(
    ships.map(({ navigation, ...ship }) => {
      const row = { gameId, ...ship, navigation: navigation.type }
      if (navigation.type === NavigationStateType.STATIONED) {
        const at = bodyIds(navigation.at)
        return { ...row, atStarId: at.starId, atPlanetId: at.planetId }
      }
      const origin = bodyIds(navigation.origin)
      const destination = bodyIds(navigation.destination)
      return {
        ...row,
        originStarId: origin.starId,
        originPlanetId: origin.planetId,
        destinationStarId: destination.starId,
        destinationPlanetId: destination.planetId,
      }
    }),
  )
}

function bodyIds(body: BodyRef): { starId: StarId | null; planetId: PlanetId | null } {
  return body.type === BodyRefType.STAR ? { starId: body.starId, planetId: null } : { starId: null, planetId: body.planetId }
}

export async function getGameShips(gameId: GameId, tx: Transaction): Promise<Ship[]> {
  const rows = await tx.select().from(shipsTable).where(eq(shipsTable.gameId, gameId)).orderBy(shipsTable.id)
  return rows.map((row) => ({
    id: row.id,
    ownerPlayerId: row.ownerPlayerId,
    type: row.type,
    navigation: toNavigation(row),
  }))
}

function toNavigation(row: typeof shipsTable.$inferSelect): NavigationState {
  if (row.navigation === NavigationStateType.STATIONED) {
    return NavigationState.stationed({ at: toBody(row.atStarId, row.atPlanetId) })
  }
  return NavigationState.inTransit({
    origin: toBody(row.originStarId, row.originPlanetId),
    destination: toBody(row.destinationStarId, row.destinationPlanetId),
  })
}

function toBody(starId: StarId | null, planetId: PlanetId | null): BodyRef {
  if (starId !== null) {
    return BodyRef.star({ starId })
  }
  Assert.isDefined(planetId)
  return BodyRef.planet({ planetId })
}
