import { z } from "zod"
import { BuildShipOrderSchema } from "#shared/domain/orders/variants/BuildShipOrder.ts"
import { BuildStructureOrderSchema } from "#shared/domain/orders/variants/BuildStructureOrder.ts"
import { ClaimPlanetOrderSchema } from "#shared/domain/orders/variants/ClaimPlanetOrder.ts"
import { DonateResourceOrderSchema } from "#shared/domain/orders/variants/DonateResourceOrder.ts"
import { LoadCargoOrderSchema } from "#shared/domain/orders/variants/LoadCargoOrder.ts"
import { MoveShipOrderSchema } from "#shared/domain/orders/variants/MoveShipOrder.ts"
import { UnloadCargoOrderSchema } from "#shared/domain/orders/variants/UnloadCargoOrder.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

export const OrderSubmissionSchema = z.discriminatedUnion("type", [
  BuildStructureOrderSchema.omit({ playerId: true }),
  BuildShipOrderSchema.omit({ playerId: true }),
  MoveShipOrderSchema.omit({ playerId: true }),
  LoadCargoOrderSchema.omit({ playerId: true }),
  UnloadCargoOrderSchema.omit({ playerId: true }),
  DonateResourceOrderSchema.omit({ playerId: true }),
  ClaimPlanetOrderSchema.omit({ playerId: true }),
])

export type Order = z.infer<typeof OrderSchema>
export const OrderSchema = OrderSubmissionSchema.and(z.object({ playerId: PlayerIdSchema }))
