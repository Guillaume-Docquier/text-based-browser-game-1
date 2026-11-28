import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { ShipType } from "shared/domain/world/ships/Ship.ts"
import { z } from "zod"
const target = z.object({ gameId: z.coerce.number().pipe(GameIdSchema), turn: z.int().positive() })
export const ShipbuildCommandSchema = z.discriminatedUnion("action", [
  target.extend({ action: z.literal("submit"), yardId: BuildingSchema.shape.id, type: z.enum(ShipType) }),
  target.extend({ action: z.literal("cancel"), orderId: z.uuid() }),
])
export type ShipbuildCommand = z.infer<typeof ShipbuildCommandSchema>
