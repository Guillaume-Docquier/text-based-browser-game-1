import { z } from "zod"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema, ShipType, type Ship } from "#shared/domain/world/ships/Ship.ts"

export const ClaimOrderSchema = z.object({ id: z.uuid(), shipId: ShipIdSchema, planetId: PlanetIdSchema })
export type ClaimOrder = z.infer<typeof ClaimOrderSchema>
export function canClaimPlanet(
  ship: Pick<Ship, "type" | "ownerPlayerId" | "planetId">,
  planet: Pick<Planet, "id" | "ownerPlayerId">,
  playerId: PlayerId,
): boolean {
  return (
    ship.type === ShipType.COLONY_SHIP && ship.ownerPlayerId === playerId && ship.planetId === planet.id && planet.ownerPlayerId === null
  )
}
