import { z } from "zod"
import { canAfford } from "#shared/domain/games/credits.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipType } from "#shared/domain/world/ships/Ship.ts"
import { BuildingSchema, type BuildingId } from "./Building.ts"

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

export function shipbuildProblem(
  yardId: BuildingId,
  orders: readonly ShipbuildOrder[],
  available: string,
  type: ShipType,
): "YARD_RESERVED" | "INSUFFICIENT_CREDITS" | undefined {
  if (orders.some((order) => order.yardId === yardId)) {
    return "YARD_RESERVED"
  }
  if (!canAfford(available, SHIPBUILD_COST[type])) {
    return "INSUFFICIENT_CREDITS"
  }
  return undefined
}
