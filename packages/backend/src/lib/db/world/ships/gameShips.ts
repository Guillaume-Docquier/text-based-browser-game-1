import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import type { ShipDelta } from "shared/turn-resolution/game-state-deltas/ShipDelta.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { shipsTable } from "#lib/db/schema.ts"

export async function insertGameShips(gameId: GameId, ships: readonly Ship[], tx: Transaction): Promise<void> {
  if (ships.length === 0) {
    return
  }

  await tx.insert(shipsTable).values(ships.map(({ navigation, ...ship }) => ({ gameId, ...ship, ...navigationColumns(navigation) })))
}

export async function removeGameShips(gameId: GameId, shipIds: ShipId[], tx: Transaction): Promise<void> {
  if (shipIds.length === 0) {
    return
  }

  const removed = await tx
    .delete(shipsTable)
    .where(and(eq(shipsTable.gameId, gameId), inArray(shipsTable.id, shipIds)))
    .returning({ id: shipsTable.id })
  Assert.isTrue(removed.length === shipIds.length)
}

export async function updateGameShips(gameId: GameId, deltas: Iterable<ShipDelta>, tx: Transaction): Promise<void> {
  for (const delta of deltas) {
    const updated = await tx
      .update(shipsTable)
      .set(deltaToRow(delta))
      .where(and(eq(shipsTable.gameId, gameId), eq(shipsTable.id, delta.id)))
      .returning({ id: shipsTable.id })
    Assert.isTrue(updated.length === 1)
  }
}

function deltaToRow({ id: _id, navigation, ...changes }: ShipDelta): Partial<typeof shipsTable.$inferSelect> {
  return navigation === undefined ? changes : { ...changes, ...navigationColumns(navigation) }
}

function navigationColumns(
  navigation: NavigationState,
): Pick<
  typeof shipsTable.$inferSelect,
  | "navigation"
  | "atStarId"
  | "atPlanetId"
  | "originStarId"
  | "originPlanetId"
  | "destinationStarId"
  | "destinationPlanetId"
  | "departureSpeed"
  | "turnsTraveled"
  | "turnsRequired"
> {
  if (navigation.type === NavigationStateType.STATIONED) {
    const at = bodyIds(navigation.at)
    return {
      navigation: navigation.type,
      atStarId: at.starId,
      atPlanetId: at.planetId,
      originStarId: null,
      originPlanetId: null,
      destinationStarId: null,
      destinationPlanetId: null,
      departureSpeed: null,
      turnsTraveled: null,
      turnsRequired: null,
    }
  }
  const origin = bodyIds(navigation.origin)
  const destination = bodyIds(navigation.destination)
  return {
    navigation: navigation.type,
    atStarId: null,
    atPlanetId: null,
    originStarId: origin.starId,
    originPlanetId: origin.planetId,
    destinationStarId: destination.starId,
    destinationPlanetId: destination.planetId,
    departureSpeed: navigation.departureSpeed,
    turnsTraveled: navigation.turnsTraveled,
    turnsRequired: navigation.turnsRequired,
  }
}

function bodyIds(body: BodyRef): { starId: StarId | null; planetId: PlanetId | null } {
  return body.type === BodyRefType.STAR ? { starId: body.starId, planetId: null } : { starId: null, planetId: body.planetId }
}

export async function getGameShips(gameId: GameId, tx: Transaction): Promise<Ship[]> {
  const rows = await tx.select().from(shipsTable).where(eq(shipsTable.gameId, gameId)).orderBy(shipsTable.id)
  return rows.map(toShip)
}

export async function getShipById(gameId: GameId, shipId: ShipId, tx: Transaction): Promise<Ship | undefined> {
  const [row] = await tx
    .select()
    .from(shipsTable)
    .where(and(eq(shipsTable.gameId, gameId), eq(shipsTable.id, shipId)))
  return row === undefined ? undefined : toShip(row)
}

export async function getManyShipsById(gameId: GameId, shipIds: readonly ShipId[], tx: Transaction): Promise<Ship[]> {
  const rows = await tx
    .select()
    .from(shipsTable)
    .where(and(eq(shipsTable.gameId, gameId), inArray(shipsTable.id, shipIds)))
    .orderBy(shipsTable.id)
  return rows.map(toShip)
}

function toShip(row: typeof shipsTable.$inferSelect): Ship {
  return {
    id: row.id,
    x: row.x,
    y: row.y,
    ownerPlayerId: row.ownerPlayerId,
    type: row.type,
    navigation: toNavigation(row),
  }
}

function toNavigation(row: typeof shipsTable.$inferSelect): NavigationState {
  if (row.navigation === NavigationStateType.STATIONED) {
    return NavigationState.stationed({ at: toBody(row.atStarId, row.atPlanetId) })
  }
  Assert.isDefined(row.departureSpeed)
  Assert.isDefined(row.turnsTraveled)
  Assert.isDefined(row.turnsRequired)
  return NavigationState.inTransit({
    departureSpeed: row.departureSpeed,
    turnsTraveled: row.turnsTraveled,
    turnsRequired: row.turnsRequired,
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
