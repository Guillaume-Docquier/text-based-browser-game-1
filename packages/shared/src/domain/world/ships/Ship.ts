import { z } from "zod"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { ShipIdSchema } from "./ShipId.ts"
import { ShipNavigationSchema } from "./ShipNavigation.ts"
import { ShipTypeSchema } from "./ShipType.ts"

export type Ship = z.infer<typeof ShipSchema>
export const ShipSchema = z.object({
  id: ShipIdSchema,
  ownerPlayerId: PlayerIdSchema,
  type: ShipTypeSchema,
  navigation: ShipNavigationSchema,
})
