import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray, or } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "shared/domain/world/resources/Resource.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { ResourceDelta } from "shared/turn-resolution/game-state-deltas/ResourceDelta.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { resourcesTable } from "#lib/db/schema.ts"

type Inventories = { planetIds: readonly PlanetId[]; shipIds: readonly ShipId[] }

export async function getGameResources(gameId: GameId, tx: Transaction, only?: Inventories): Promise<Resource[]> {
  const locations =
    only === undefined ? undefined : or(inArray(resourcesTable.planetId, only.planetIds), inArray(resourcesTable.shipId, only.shipIds))
  const rows = await tx
    .select()
    .from(resourcesTable)
    .where(and(eq(resourcesTable.gameId, gameId), locations))
    .orderBy(resourcesTable.id)
  return rows.map(({ id, type, planetId, shipId }) => {
    if (planetId !== null) {
      return { id, type, location: InventoryRef.planet({ planetId }) }
    }
    Assert.isDefined(shipId)
    return { id, type, location: InventoryRef.ship({ shipId }) }
  })
}

function locationColumns(location: InventoryRef): { planetId: PlanetId | null; shipId: ShipId | null } {
  return location.type === InventoryRefType.PLANET
    ? { planetId: location.planetId, shipId: null }
    : { planetId: null, shipId: location.shipId }
}

export async function insertGameResources(gameId: GameId, resources: readonly Resource[], tx: Transaction): Promise<void> {
  if (resources.length === 0) {
    return
  }
  await tx.insert(resourcesTable).values(resources.map(({ id, type, location }) => ({ gameId, id, type, ...locationColumns(location) })))
}

export async function updateGameResources(gameId: GameId, deltas: Iterable<ResourceDelta>, tx: Transaction): Promise<void> {
  for (const delta of deltas) {
    const updated = await tx
      .update(resourcesTable)
      .set(deltaToRow(delta))
      .where(and(eq(resourcesTable.gameId, gameId), eq(resourcesTable.id, delta.id)))
      .returning({ id: resourcesTable.id })
    Assert.isTrue(updated.length === 1)
  }
}

function deltaToRow({ id: _id, location, ...changes }: ResourceDelta): Partial<typeof resourcesTable.$inferSelect> {
  return { ...changes, ...locationColumns(location) }
}
