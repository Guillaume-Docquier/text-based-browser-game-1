import { AcceptedOrderSchema, SubmitOrderSchema } from "shared/domain/orders/Order.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { OutputOwnershipSchema } from "shared/domain/world/warehouse.ts"
import { z } from "zod"
import { snapshotStream } from "./snapshotStream.ts"

export const PlanningTurnSchema = SubmitOrderSchema.omit({ payload: true })
export const PlanningAudienceSchema = PlanningTurnSchema.extend({ playerId: PlayerIdSchema })
export type PlanningAudience = z.infer<typeof PlanningAudienceSchema>

export const PrivatePlanningStateSchema = PlanningAudienceSchema.extend({
  orders: z.array(AcceptedOrderSchema),
  settings: z.object({ mineOutputs: z.array(z.object({ mineId: BuildingIdSchema, output: OutputOwnershipSchema })) }),
})
export type PrivatePlanningState = z.infer<typeof PrivatePlanningStateSchema>
export const PrivatePlanningStateStreamSchema = snapshotStream(PrivatePlanningStateSchema)
