import { z } from "zod"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { NavigationStateSchema } from "./NavigationState.ts"
import { ShipIdSchema } from "./ShipId.ts"
import { ShipTypeSchema } from "./ShipType.ts"

export type Ship = z.infer<typeof ShipSchema>
export const ShipSchema = z.object({
  id: ShipIdSchema,
  ownerPlayerId: PlayerIdSchema,
  type: ShipTypeSchema,
  x: z.number(),
  y: z.number(),
  cargoMass: z.number(),
  navigation: NavigationStateSchema,
})
