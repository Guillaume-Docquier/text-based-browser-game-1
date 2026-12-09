import { z } from "zod"
import { BuildShipOrderDetailsSchema } from "#shared/domain/orders/details/BuildShipOrderDetails.ts"
import { BuildStructureOrderDetailsSchema } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { ClaimPlanetOrderDetailsSchema } from "#shared/domain/orders/details/ClaimPlanetOrderDetails.ts"
import { DonateResourceOrderDetailsSchema } from "#shared/domain/orders/details/DonateResourceOrderDetails.ts"
import { LoadCargoOrderDetailsSchema } from "#shared/domain/orders/details/LoadCargoOrderDetails.ts"
import { MoveShipOrderDetailsSchema } from "#shared/domain/orders/details/MoveShipOrderDetails.ts"
import { RefineResourcesOrderDetailsSchema } from "#shared/domain/orders/details/RefineResourcesOrderDetails.ts"
import { UnloadCargoOrderDetailsSchema } from "#shared/domain/orders/details/UnloadCargoOrderDetails.ts"

export type OrderDetails = z.infer<typeof OrderDetailsSchema>
export const OrderDetailsSchema = z.discriminatedUnion("type", [
  BuildStructureOrderDetailsSchema,
  BuildShipOrderDetailsSchema,
  MoveShipOrderDetailsSchema,
  LoadCargoOrderDetailsSchema,
  UnloadCargoOrderDetailsSchema,
  DonateResourceOrderDetailsSchema,
  ClaimPlanetOrderDetailsSchema,
  RefineResourcesOrderDetailsSchema,
])
