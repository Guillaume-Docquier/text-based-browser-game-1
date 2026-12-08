import { z } from "zod"
import { BuildingSchema } from "#shared/domain/world/buildings/Building.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipType } from "#shared/domain/world/ships/Ship.ts"

export const SHIPBUILD_COST = { [ShipType.TRANSPORT]: 25, [ShipType.SCOUT]: 15, [ShipType.COLONY_SHIP]: 35 } satisfies Record<
  ShipType,
  number
>
export const ShipbuildOrderSchema = z.object({
  id: z.uuid(),
  yardId: BuildingSchema.shape.id,
  planetId: PlanetIdSchema,
  type: z.enum(ShipType),
  cost: z.number().nonnegative(),
})
export type ShipbuildOrder = z.infer<typeof ShipbuildOrderSchema>
