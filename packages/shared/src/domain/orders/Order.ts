import { z } from "zod"
import { OrderIdSchema } from "#shared/domain/orders/OrderId.ts"
import { BuildShipOrderSchema } from "#shared/domain/orders/variants/BuildShipOrder.ts"
import { BuildStructureOrderSchema } from "#shared/domain/orders/variants/BuildStructureOrder.ts"
import { ClaimPlanetOrderSchema } from "#shared/domain/orders/variants/ClaimPlanetOrder.ts"
import { DonateResourceOrderSchema } from "#shared/domain/orders/variants/DonateResourceOrder.ts"
import { LoadCargoOrderSchema } from "#shared/domain/orders/variants/LoadCargoOrder.ts"
import { MoveShipOrderSchema } from "#shared/domain/orders/variants/MoveShipOrder.ts"
import { UnloadCargoOrderSchema } from "#shared/domain/orders/variants/UnloadCargoOrder.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

const submissionFields = { gameId: true, turn: true, type: true, payload: true } as const

export const OrderSubmissionSchema = z.discriminatedUnion("type", [
  BuildStructureOrderSchema.pick(submissionFields),
  BuildShipOrderSchema.pick(submissionFields),
  MoveShipOrderSchema.pick(submissionFields),
  LoadCargoOrderSchema.pick(submissionFields),
  UnloadCargoOrderSchema.pick(submissionFields),
  DonateResourceOrderSchema.pick(submissionFields),
  ClaimPlanetOrderSchema.pick(submissionFields),
])

export type Order = z.infer<typeof OrderSchema>
export const OrderSchema = OrderSubmissionSchema.and(z.object({ id: OrderIdSchema, playerId: PlayerIdSchema }))
