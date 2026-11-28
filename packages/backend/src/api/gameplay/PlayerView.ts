import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BuildingIdSchema, BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { ConstructionOrderSchema } from "shared/domain/world/buildings/ConstructionOrder.ts"
import { RefineOrderSchema } from "shared/domain/world/buildings/RefineOrder.ts"
import { ShipbuildOrderSchema } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import { StockpilesSchema, PileSchema, ItemSchema } from "shared/domain/world/Item.ts"
import { PlanetSchema } from "shared/domain/world/planets/Planet.ts"
import { ReleaseOrderSchema } from "shared/domain/world/ReleaseOrder.ts"
import { ClaimOrderSchema } from "shared/domain/world/ships/ClaimOrder.ts"
import { LoadOrderSchema } from "shared/domain/world/ships/LoadOrder.ts"
import { ShipSchema } from "shared/domain/world/ships/Ship.ts"
import { MoveOrderSchema } from "shared/domain/world/ships/travel.ts"
import { UnloadOrderSchema } from "shared/domain/world/ships/UnloadOrder.ts"
import { StarSchema } from "shared/domain/world/stars/Star.ts"
import { PointFractionSchema } from "shared/domain/world/transportPoints.ts"
import { z } from "zod"

export type PlayerViewPlayer = z.infer<typeof PlayerViewPlayerSchema>
export const PlayerViewPlayerSchema = z.object({
  id: PlayerIdSchema,
  color: PlayerColorSchema,
})

const publicPlanet = PlanetSchema.pick({ id: true, name: true, coordinates: true, x: true, y: true })
const VisiblePlanetSchema = z.discriminatedUnion("observation", [
  PlanetSchema.extend({ observation: z.enum(["current", "remembered"]), observedTurn: z.int().nullable() }),
  publicPlanet.extend({
    observation: z.literal("unknown"),
    observedTurn: z.null(),
    ownerPlayerId: z.null(),
    biome: z.null(),
    size: z.null(),
    area: z.null(),
    metalProduction: z.null(),
    remainingMetalDeposit: z.null(),
  }),
])
export type PlayerView = z.infer<typeof PlayerViewSchema>
export const PlayerViewSchema = z.object({
  gameId: GameIdSchema,
  availableCredits: z.string(),
  player: PlayerViewPlayerSchema.extend({ creditBalance: z.number().nonnegative(), creditBalanceExact: z.string() }),
  opponents: z.record(PlayerIdSchema, PlayerViewPlayerSchema),
  galaxy: z.object({ systems: z.array(z.object({ star: StarSchema, planets: z.array(VisiblePlanetSchema) })) }),
  ships: z.array(
    ShipSchema.extend({
      thrust: z.number(),
      emptyMass: z.number(),
      currentSpeed: z.number().positive(),
      occupiedSlots: z.int().nonnegative(),
      cargoSize: z.int().nonnegative(),
      cargo: z.array(ItemSchema),
      order: MoveOrderSchema.nullable(),
      position: z.object({ x: z.number(), y: z.number() }).nullable(),
    }),
  ),
  scores: z.record(
    PlayerIdSchema,
    z.object({ production: z.int().nonnegative(), transport: PointFractionSchema, refining: z.int().nonnegative() }),
  ),
  standings: z.array(z.object({ playerId: PlayerIdSchema, rank: z.int().positive(), total: PointFractionSchema })).nullable(),
  ending: z.object({ outcome: z.enum(["SUCCESS", "LOSS"]).nullable(), turn: z.int().positive().nullable() }).nullable(),
  swarm: z.object({ progress: z.int().nonnegative(), target: z.int().positive() }),
  stockpiles: StockpilesSchema,
  mineOutputs: z.array(z.object({ mineId: BuildingIdSchema, pile: PileSchema })),
  unloadOrders: z.array(UnloadOrderSchema),
  loadOrders: z.array(LoadOrderSchema),
  refineOrders: z.array(RefineOrderSchema),
  releaseOrders: z.array(ReleaseOrderSchema),
  claimOrders: z.array(ClaimOrderSchema),
  shipbuildOrders: z.array(ShipbuildOrderSchema),
  constructionOrders: z.array(ConstructionOrderSchema),
  buildings: z.array(BuildingSchema),
  turn: z.number().nullable(),
})
