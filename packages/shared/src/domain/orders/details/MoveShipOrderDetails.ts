import { z } from "zod"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRefSchema } from "#shared/domain/world/BodyRef.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"

export type MoveShipOrderDetails = z.infer<typeof MoveShipOrderDetailsSchema>
export const MoveShipOrderDetailsSchema = z.object({
  type: z.literal(OrderType.MOVE_SHIP),
  shipId: ShipIdSchema,
  destination: BodyRefSchema,
})
