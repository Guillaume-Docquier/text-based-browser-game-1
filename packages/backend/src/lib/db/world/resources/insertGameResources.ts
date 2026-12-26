import type { GameId } from "shared/domain/games/GameId.ts"
import type { Resource } from "shared/domain/world/resources/Resource.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { resourcesTable } from "#lib/db/schema.ts"

export async function insertGameResources(gameId: GameId, resources: readonly Resource[], tx: Transaction): Promise<void> {
  if (resources.length === 0) {
    return
  }

  await tx.insert(resourcesTable).values(resources.map((resource) => ({ gameId, ...resource })))
}
