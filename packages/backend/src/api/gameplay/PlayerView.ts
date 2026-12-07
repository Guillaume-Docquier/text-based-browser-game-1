import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { PlayerColorSchema } from "shared/domain/players/PlayerColor.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { BuildingSchema } from "shared/domain/world/buildings/Building.ts"
import { PlanetSchema } from "shared/domain/world/planets/Planet.ts"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import { ShipSchema } from "shared/domain/world/ships/Ship.ts"
import { StarSchema } from "shared/domain/world/stars/Star.ts"
import { PointFractionSchema } from "shared/domain/world/transportPoints.ts"
import { LocatedItemSchema } from "shared/domain/world/warehouse.ts"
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
      cargo: z.array(LocatedItemSchema),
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
  warehouses: z.object({
    colonies: z.array(z.object({ planetId: PlanetIdSchema, items: z.array(LocatedItemSchema) })),
    sun: z.object({ items: z.array(LocatedItemSchema) }),
  }),
  buildings: z.array(BuildingSchema),
  turn: z.number().nullable(),
})
