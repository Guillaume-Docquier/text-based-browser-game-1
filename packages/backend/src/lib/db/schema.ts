import { eq, ne, sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"
import type { Alias } from "shared/domain/accounts/Alias.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BuildingType, type Building, type BuildingId } from "shared/domain/world/buildings/Building.ts"
import type { ConstructionOrder, ConstructionOrderId } from "shared/domain/world/buildings/ConstructionOrder.ts"
import { ItemType, type ItemId, type Metal } from "shared/domain/world/Item.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { ShipType, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { Trip, TravelRoute } from "shared/domain/world/ships/travel.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { PlanetFacts } from "shared/domain/world/vision.ts"
import { OutputOwnershipSchema } from "shared/domain/world/warehouse.ts"
import type { MatchOutcome } from "shared/turn-resolution/endingAfterTurn.ts"
import { accountIdColumn } from "#lib/db/accounts/AccountId.ts"
import { gameIdColumn } from "#lib/db/games/GameId.ts"
import { planetIdColumn } from "#lib/db/planets/PlanetId.ts"
import { planetNameColumn } from "#lib/db/planets/PlanetName.ts"
import { playerIdColumn } from "#lib/db/players/PlayerId.ts"
import { starIdColumn } from "#lib/db/stars/StarId.ts"

function pgEnumify<TEnumLike extends string>(enumLike: Record<string, TEnumLike>): [TEnumLike, ...TEnumLike[]] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- This is trusted code
  return Object.values(enumLike) as [TEnumLike, ...TEnumLike[]]
}

export const gameStatusEnum = pgEnum("game_status", pgEnumify(GameStatus))
export const turnStatusEnum = pgEnum("turn_status", pgEnumify(TurnStatus))
export const shipTypeEnum = pgEnum("ship_type", pgEnumify(ShipType))
export const outputOwnershipEnum = pgEnum("output_ownership", pgEnumify(OutputOwnershipSchema.enum))
export const itemTypeEnum = pgEnum("item_type", pgEnumify(ItemType))
export const buildingTypeEnum = pgEnum("building_type", pgEnumify(BuildingType))
export const planetBiomeEnum = pgEnum("planet_biome", pgEnumify(PlanetBiome))
export const planetSizeEnum = pgEnum("planet_size", pgEnumify(PlanetSize))
export const playerColorEnum = pgEnum("player_color", pgEnumify(PlayerColor))

export const accountsTable = pgTable(
  "accounts",
  {
    id: accountIdColumn("id").primaryKey().defaultRandom(),
    authId: text("auth_id").notNull(),
    email: text("email"),
    alias: text("alias").$type<Alias>().notNull(),
    onboarded: boolean("onboarded").notNull(),
  },
  (table) => [uniqueIndex("auth_id_idx").on(table.authId), uniqueIndex("accounts_alias_unique").on(sql`lower(${table.alias})`)],
)

export const gamesTable = pgTable("games", {
  id: gameIdColumn("id").primaryKey().generatedAlwaysAsIdentity(),
  createdByAccountId: accountIdColumn("created_by_account_id")
    .notNull()
    .references(() => accountsTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  startedAt: timestamp("started_at"),
  swarmTarget: integer("swarm_target"),
  finalTurn: integer("final_turn"),
  outcome: text("outcome").$type<MatchOutcome>(),
  endedAt: timestamp("ended_at"),
  status: gameStatusEnum("status").notNull().default(GameStatus.WAITING_FOR_PLAYERS),

  name: text("name").notNull(),
  nbSeats: integer("nb_seats").notNull(),
  turnIntervalSeconds: integer("turn_interval_seconds").notNull(),
  mapGenerationSeed: bigint("map_generation_seed", { mode: "number" }).notNull(),
})

export const playersTable = pgTable(
  "players",
  {
    gameId: gameIdColumn("game_id")
      .notNull()
      .references(() => gamesTable.id, { onDelete: "cascade" }),
    playerId: playerIdColumn("player_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    color: playerColorEnum("color").notNull(),
    creditBalance: numeric("credit_balance", { mode: "number" }),
    isReady: boolean("is_ready").notNull().default(false),
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.gameId, table.playerId],
    }),
    unique("players_game_id_color_unique").on(table.gameId, table.color),
  ],
)

export const turnsTable = pgTable(
  "turns",
  {
    gameId: gameIdColumn("game_id")
      .notNull()
      .references(() => gamesTable.id, { onDelete: "cascade" }),
    turn: integer("turn").notNull(),
    status: turnStatusEnum("status").notNull(),
    startedAt: timestamp("started_at").notNull(),
    endsAt: timestamp("ends_at").notNull(),
    closedAt: timestamp("closed_at"),
    rngGeneratorState: bigint("rng_generator_state", { mode: "number" }).notNull(),
    rngSpareNormal: doublePrecision("rng_spare_normal"),
  },
  (table) => [
    primaryKey({
      columns: [table.gameId, table.turn],
    }),
    uniqueIndex("turns_one_open_turn_per_game_unique").on(table.gameId).where(ne(table.status, TurnStatus.COMPLETED).inlineParams()),
    index("turns_status_ends_at_idx").on(table.status, table.endsAt),
  ],
)

export const turnsProcessingTable = pgTable(
  "turns_processing",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    scheduledFor: timestamp("scheduled_for").notNull(),
    processingStartedAt: timestamp("processing_started_at"),
    processingEndedAt: timestamp("processing_ended_at"),
  },
  (table) => [
    primaryKey({
      columns: [table.gameId, table.turn],
    }),
    foreignKey({
      columns: [table.gameId, table.turn],
      foreignColumns: [turnsTable.gameId, turnsTable.turn],
      name: "turns_processing_game_id_turn_turns_fk",
    }).onDelete("cascade"),
    index("turns_processing_scheduled_for_idx").on(table.scheduledFor),
  ],
)

export const starsTable = pgTable(
  "stars",
  {
    gameId: gameIdColumn("game_id")
      .notNull()
      .references(() => gamesTable.id, { onDelete: "cascade" }),
    id: starIdColumn("id").notNull(),
    name: text("name").notNull(),
    coordinates: text("coordinates").notNull(),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.gameId, table.id],
    }),
  ],
)

export const planetsTable = pgTable(
  "planets",
  {
    gameId: gameIdColumn("game_id").notNull(),
    starId: starIdColumn("star_id").notNull(),
    id: planetIdColumn("id").notNull(),
    ownerPlayerId: playerIdColumn("owner_player_id"),
    name: planetNameColumn("name").notNull(),
    coordinates: text("coordinates").notNull(),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    biome: planetBiomeEnum("biome").notNull(),
    size: planetSizeEnum("size").notNull(),
    metalProduction: integer("metal_production").notNull(),
    remainingMetalDeposit: integer("remaining_metal_deposit").notNull(),
    area: integer("area").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.gameId, table.id],
    }),
    foreignKey({
      columns: [table.gameId, table.starId],
      foreignColumns: [starsTable.gameId, starsTable.id],
      name: "planets_gameId_starId_planets_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.ownerPlayerId],
      foreignColumns: [playersTable.gameId, playersTable.playerId],
      name: "planets_gameId_ownerPlayerId_game_players_fk",
    }),
  ],
)

export const buildingsTable = pgTable(
  "buildings",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: uuid("id").$type<BuildingId>().defaultRandom().notNull(),
    type: buildingTypeEnum("type").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    site: integer("site").notNull(),
    mineOutput: outputOwnershipEnum("mine_output"),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    foreignKey({ columns: [table.gameId, table.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    unique("buildings_one_per_site").on(table.gameId, table.planetId, table.site),
    uniqueIndex("buildings_one_command_center_per_planet")
      .on(table.gameId, table.planetId)
      .where(eq(table.type, BuildingType.COMMAND_CENTER).inlineParams()),
  ],
)

export const shipsTable = pgTable(
  "ships",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: text("id").$type<ShipId>().notNull(),
    type: shipTypeEnum("type").notNull(),
    ownerPlayerId: playerIdColumn("owner_player_id").notNull(),
    planetId: planetIdColumn("planet_id"),
    starId: starIdColumn("star_id"),
    trip: jsonb("trip").$type<Trip>(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    check("ships_exactly_one_location", sql`num_nonnulls(${table.planetId},${table.starId},${table.trip}) = 1`),
    foreignKey({ columns: [table.gameId, table.starId], foreignColumns: [starsTable.gameId, starsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.ownerPlayerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
    foreignKey({ columns: [table.gameId, table.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
  ],
)

export const itemsTable = pgTable(
  "items",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: text("id").$type<ItemId>().notNull(),
    type: itemTypeEnum("type").notNull(),
    producerPlayerId: playerIdColumn("producer_player_id").notNull(),
    producedTurn: integer("produced_turn").notNull(),
    originPlanetId: planetIdColumn("origin_planet_id").notNull(),
    originSite: integer("origin_site").notNull(),
    components: jsonb("components").$type<Metal[]>(),
    planetId: planetIdColumn("planet_id"),
    starId: starIdColumn("star_id"),
    deliveredTurn: integer("delivered_turn"),
    deliveringPlayerId: playerIdColumn("delivering_player_id"),
    shipId: text("ship_id").$type<ShipId>(),
    ownerPlayerId: playerIdColumn("owner_player_id"),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.id] }),
    check(
      "items_one_location",
      sql`num_nonnulls(${t.planetId},${t.starId},${t.shipId})=1 AND (${t.starId} IS NULL OR (${t.starId}=${SUN_ID} AND ${t.ownerPlayerId} IS NULL))`.inlineParams(),
    ),
    foreignKey({ columns: [t.gameId, t.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }).onDelete("cascade"),
    check(
      "items_sun_delivery",
      sql`(${t.deliveredTurn} IS NULL AND ${t.deliveringPlayerId} IS NULL) OR (${t.deliveredTurn} IS NOT NULL AND ${t.deliveringPlayerId} IS NOT NULL AND ${t.starId} IS NOT NULL AND ${t.starId}=${SUN_ID})`.inlineParams(),
    ),
    foreignKey({ columns: [t.gameId, t.deliveringPlayerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
    foreignKey({ columns: [t.gameId, t.ownerPlayerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.producerPlayerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
    foreignKey({ columns: [t.gameId, t.originPlanetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.starId], foreignColumns: [starsTable.gameId, starsTable.id] }).onDelete("cascade"),
  ],
)

export const itemHaulLegsTable = pgTable(
  "item_haul_legs",
  {
    gameId: gameIdColumn("game_id").notNull(),
    itemId: text("item_id").$type<ItemId>().notNull(),
    turn: integer("turn").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    distance: doublePrecision("distance").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.itemId, t.turn] }),
    foreignKey({ columns: [t.gameId, t.itemId], foreignColumns: [itemsTable.gameId, itemsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
  ],
)

export const refineOrdersTable = pgTable(
  "refine_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    refineryId: uuid("refinery_id").$type<BuildingId>().notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    itemIds: jsonb("item_ids").$type<ItemId[]>().notNull(),
    output: outputOwnershipEnum("output").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.turn, t.id] }),
    unique("one_refinement_per_refinery_turn").on(t.gameId, t.turn, t.refineryId),
    foreignKey({ columns: [t.gameId, t.refineryId], foreignColumns: [buildingsTable.gameId, buildingsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
  ],
)

export const unloadOrdersTable = pgTable(
  "unload_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    shipId: text("ship_id").$type<ShipId>().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id"),
    starId: starIdColumn("star_id"),
    output: outputOwnershipEnum("output").notNull(),
    itemIds: jsonb("item_ids").$type<ItemId[]>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.turn, t.id] }),
    unique("one_unload_per_ship_turn").on(t.gameId, t.turn, t.shipId),
    check(
      "unload_one_destination",
      sql`num_nonnulls(${t.planetId},${t.starId})=1 AND (${t.starId} IS NULL OR (${t.starId}=${SUN_ID} AND ${t.output}='public'))`.inlineParams(),
    ),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.starId], foreignColumns: [starsTable.gameId, starsTable.id] }).onDelete("cascade"),
  ],
)
export const loadOrdersTable = pgTable(
  "load_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    shipId: text("ship_id").$type<ShipId>().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    itemIds: jsonb("item_ids").$type<ItemId[]>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.turn, t.id] }),
    unique("one_load_per_ship_turn").on(t.gameId, t.turn, t.shipId),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
  ],
)
export const releaseOrdersTable = pgTable(
  "release_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.turn, t.id] }),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
  ],
)
export const releaseOrderItemsTable = pgTable(
  "release_order_items",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    orderId: uuid("order_id").notNull(),
    itemId: text("item_id").$type<ItemId>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.turn, t.itemId] }),
    foreignKey({
      columns: [t.gameId, t.turn, t.orderId],
      foreignColumns: [releaseOrdersTable.gameId, releaseOrdersTable.turn, releaseOrdersTable.id],
    }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.itemId], foreignColumns: [itemsTable.gameId, itemsTable.id] }).onDelete("cascade"),
  ],
)
export const moveOrdersTable = pgTable(
  "move_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    shipId: text("ship_id").$type<ShipId>().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    route: jsonb("route").$type<TravelRoute>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    unique("one_move_per_ship_per_turn").on(table.gameId, table.turn, table.shipId),
    foreignKey({ columns: [table.gameId, table.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
  ],
)

export const claimOrdersTable = pgTable(
  "claim_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    shipId: text("ship_id").$type<ShipId>().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    unique("one_claim_per_player_planet_turn").on(table.gameId, table.turn, table.playerId, table.planetId),
    foreignKey({ columns: [table.gameId, table.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    unique("one_claim_per_ship_per_turn").on(table.gameId, table.turn, table.shipId),
    foreignKey({ columns: [table.gameId, table.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
  ],
)

export const planetObservationsTable = pgTable(
  "planet_observations",
  {
    gameId: gameIdColumn("game_id").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    observedTurn: integer("observed_turn").notNull(),
    facts: jsonb("facts").$type<PlanetFacts>().notNull(),
    buildings: jsonb("buildings").$type<Building[]>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.playerId, table.planetId] }),
    foreignKey({ columns: [table.gameId, table.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
    foreignKey({ columns: [table.gameId, table.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
  ],
)

export const shipbuildOrdersTable = pgTable(
  "shipbuild_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").defaultRandom().notNull(),
    yardId: uuid("yard_id").$type<BuildingId>().notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    type: shipTypeEnum("type").notNull(),
    cost: doublePrecision("cost").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.id] }),
    unique("one_shipbuild_per_yard_per_turn").on(t.gameId, t.turn, t.yardId),
    foreignKey({ columns: [t.gameId, t.yardId], foreignColumns: [buildingsTable.gameId, buildingsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [t.gameId, t.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete("cascade"),
  ],
)
export const constructionOrdersTable = pgTable(
  "construction_orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    turn: integer("turn").notNull(),
    id: uuid("id").$type<ConstructionOrderId>().defaultRandom().notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    type: buildingTypeEnum("type").$type<ConstructionOrder["type"]>().notNull(),
    site: integer("site").notNull(),
    cost: doublePrecision("cost").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    unique("construction_orders_one_per_command_center").on(table.gameId, table.turn, table.planetId),
    foreignKey({ columns: [table.gameId, table.turn], foreignColumns: [turnsTable.gameId, turnsTable.turn] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.planetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.playerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
  ],
)
