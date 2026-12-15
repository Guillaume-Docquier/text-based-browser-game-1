import { z } from "zod"
import { BodyRefSchema } from "#shared/domain/world/BodyRef.ts"

export const NavigationState = {
  STATIONED: "STATIONED",
  IN_TRANSIT: "IN_TRANSIT",
} as const

export type ShipNavigation = z.infer<typeof ShipNavigationSchema>
export const ShipNavigationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal(NavigationState.STATIONED), at: BodyRefSchema }),
  z.strictObject({ type: z.literal(NavigationState.IN_TRANSIT), origin: BodyRefSchema, destination: BodyRefSchema }),
])
