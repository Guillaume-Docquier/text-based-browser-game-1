import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray, or } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { InventoryRefType } from "shared/domain/world/InventoryRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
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
  return rows.map((row) => ({ id: row.id, type: row.type, location: resourceLocation(row) }))
}

export async function getResourceLocations(
  gameId: GameId,
  resourceIds: readonly ResourceId[],
  tx: Transaction,
): Promise<Array<Pick<Resource, "id" | "location">>> {
  const rows = await tx
    .select({ id: resourcesTable.id, planetId: resourcesTable.planetId, shipId: resourcesTable.shipId })
    .from(resourcesTable)
    .where(and(eq(resourcesTable.gameId, gameId), inArray(resourcesTable.id, resourceIds)))
  return rows.map((row) => ({ id: row.id, location: resourceLocation(row) }))
}

function resourceLocation({ planetId, shipId }: Pick<typeof resourcesTable.$inferSelect, "planetId" | "shipId">): InventoryRef {
  if (planetId !== null) {
    return InventoryRef.planet({ planetId })
  }
  Assert.isDefined(shipId)
  return InventoryRef.ship({ shipId })
}

export async function insertGameResources(gameId: GameId, resources: readonly Resource[], tx: Transaction): Promise<void> {
  if (resources.length === 0) {
    return
  }
  await tx
    .insert(resourcesTable)
    .values(resources.map(({ id, type, location }) => ({ gameId, id, type, ...resourceLocationColumns(location) })))
}

export function resourceLocationColumns(location: InventoryRef): { planetId: PlanetId | null; shipId: ShipId | null } {
  return location.type === InventoryRefType.PLANET
    ? { planetId: location.planetId, shipId: null }
    : { planetId: null, shipId: location.shipId }
}
