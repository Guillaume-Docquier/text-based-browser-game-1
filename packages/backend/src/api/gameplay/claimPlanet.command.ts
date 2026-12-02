import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import { z } from "zod"
const target = z.object({ gameId: z.coerce.number().pipe(GameIdSchema), turn: z.int().positive() })
export const ClaimPlanetCommandSchema = z.discriminatedUnion("action", [
  target.extend({ action: z.literal("submit"), shipId: ShipIdSchema, planetId: PlanetIdSchema }),
  target.extend({ action: z.literal("cancel"), orderId: z.uuid() }),
])
export type ClaimPlanetCommand = z.infer<typeof ClaimPlanetCommandSchema>
