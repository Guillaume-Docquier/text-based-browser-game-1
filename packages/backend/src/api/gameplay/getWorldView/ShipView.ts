import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BodyRefSchema } from "shared/domain/world/BodyRef.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipIdSchema } from "shared/domain/world/ships/ShipId.ts"
import { ShipTypeSchema } from "shared/domain/world/ships/ShipType.ts"
import { z } from "zod"

const StationedNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.STATIONED),
  at: BodyRefSchema,
})

const InTransitNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  visibility: z.literal("full"),
  turnsTraveled: z.int().nonnegative(),
  turnsRequired: z.int().positive(),
  origin: BodyRefSchema,
  destination: BodyRefSchema,
})

const OpponentInTransitNavigationViewSchema = z.strictObject({
  type: z.literal(NavigationStateType.IN_TRANSIT),
  visibility: z.literal("limited"),
  orientationDegrees: z.number(),
})

const ShipNavigationViewSchema = z.union([
  StationedNavigationViewSchema,
  InTransitNavigationViewSchema,
  OpponentInTransitNavigationViewSchema,
])

export type ShipView = z.infer<typeof ShipViewSchema>
export const ShipViewSchema = z.object({
  id: ShipIdSchema,
  ownerPlayerId: PlayerIdSchema,
  type: ShipTypeSchema,
  x: z.number(),
  y: z.number(),
  navigation: ShipNavigationViewSchema,
})
