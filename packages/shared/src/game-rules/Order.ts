import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"
import { BuildingIdSchema } from "#shared/domain/world/buildings/Building.ts"
import { ItemIdSchema } from "#shared/domain/world/Item.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema, ShipType } from "#shared/domain/world/ships/Ship.ts"
import { BodyRefSchema } from "#shared/domain/world/ships/travel.ts"
import { OutputOwnershipSchema } from "#shared/domain/world/warehouse.ts"
import { ConstructibleTypeSchema } from "./buildingDefinitions.ts"

export type OrderId = Branded<"OrderId", string>
export const OrderIdSchema = z.uuid().transform(branded<OrderId>)
const items = z.array(ItemIdSchema).min(1)

export const OrderSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("movement"), shipId: ShipIdSchema, destination: BodyRefSchema.strict() }),
  z.strictObject({ type: z.literal("load"), shipId: ShipIdSchema, itemIds: items }),
  z.strictObject({ type: z.literal("unload"), shipId: ShipIdSchema, itemIds: items, output: OutputOwnershipSchema }),
  z.strictObject({
    type: z.literal("construction"),
    buildingId: BuildingIdSchema,
    site: z.int().nonnegative(),
    buildingType: ConstructibleTypeSchema,
  }),
  z.strictObject({ type: z.literal("shipbuilding"), buildingId: BuildingIdSchema, shipType: z.enum(ShipType) }),
  z.strictObject({ type: z.literal("colonization"), shipId: ShipIdSchema }),
  z.strictObject({ type: z.literal("release"), planetId: PlanetIdSchema, itemIds: items }),
  z.strictObject({
    type: z.literal("refining"),
    buildingId: BuildingIdSchema,
    itemIds: items,
    output: OutputOwnershipSchema,
  }),
])
export type Order = z.infer<typeof OrderSchema>

export const SubmitOrderSchema = z.strictObject({ gameId: GameIdSchema, turn: z.int().positive(), payload: OrderSchema })
export type SubmitOrder = z.infer<typeof SubmitOrderSchema>
export const AcceptedOrderSchema = SubmitOrderSchema.extend({ id: OrderIdSchema, playerId: PlayerIdSchema })
export type AcceptedOrder = z.infer<typeof AcceptedOrderSchema>
