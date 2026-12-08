import { z } from "zod"
import { BuildShipOrderSchema } from "#shared/domain/orders/variants/BuildShipOrder.ts"
import { BuildStructureOrderSchema } from "#shared/domain/orders/variants/BuildStructureOrder.ts"
import { ClaimPlanetOrderSchema } from "#shared/domain/orders/variants/ClaimPlanetOrder.ts"
import { DonateResourceOrderSchema } from "#shared/domain/orders/variants/DonateResourceOrder.ts"
import { LoadCargoOrderSchema } from "#shared/domain/orders/variants/LoadCargoOrder.ts"
import { MoveShipOrderSchema } from "#shared/domain/orders/variants/MoveShipOrder.ts"
import { UnloadCargoOrderSchema } from "#shared/domain/orders/variants/UnloadCargoOrder.ts"

export type Order = z.infer<typeof OrderSchema>
export const OrderSchema = z.discriminatedUnion("type", [
  BuildStructureOrderSchema,
  BuildShipOrderSchema,
  MoveShipOrderSchema,
  LoadCargoOrderSchema,
  UnloadCargoOrderSchema,
  DonateResourceOrderSchema,
  ClaimPlanetOrderSchema,
])
