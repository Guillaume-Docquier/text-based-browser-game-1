import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"
import { StarIdSchema } from "#shared/domain/world/stars/StarId.ts"

export type MoveShipOrderDetails = z.infer<typeof MoveShipOrderDetailsSchema>
export const MoveShipOrderDetailsSchema = z.object({
  type: z.literal(OrderType.MOVE_SHIP),
  shipId: ShipIdSchema,
  destinationId: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("star"),
      starId: StarIdSchema,
    }),
    z.object({
      type: z.literal("planet"),
      planetId: PlanetIdSchema,
    }),
  ]),
})
