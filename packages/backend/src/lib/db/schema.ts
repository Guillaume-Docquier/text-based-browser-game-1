import { ne, sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { PlanetPreset } from "shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { ResourceType } from "shared/domain/world/resources/ResourceType.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import { accountIdColumn } from "#lib/db/accounts/accountIdColumn.ts"
import { aliasColumn } from "#lib/db/accounts/aliasColumn.ts"
import { gameIdColumn } from "#lib/db/games/gameIdColumn.ts"
import { turnNumberColumn } from "#lib/db/games/turnNumberColumn.ts"
import { nonNegativeIntegerColumn } from "#lib/db/nonNegativeIntegerColumn.ts"
import { orderDetailsColumn } from "#lib/db/orders/orderDetailsColumn.ts"
import { orderIdColumn } from "#lib/db/orders/orderIdColumn.ts"
import { areaNumberColumn } from "#lib/db/planets/areaNumberColumn.ts"
import { planetIdColumn } from "#lib/db/planets/planetIdColumn.ts"
import { planetNameColumn } from "#lib/db/planets/planetNameColumn.ts"
import { creditsColumn } from "#lib/db/players/creditsColumn.ts"
import { playerIdColumn } from "#lib/db/players/playerIdColumn.ts"
import { positiveIntegerColumn } from "#lib/db/positiveIntegerColumn.ts"
import { starIdColumn } from "#lib/db/stars/starIdColumn.ts"
import { buildingDetailsColumn } from "#lib/db/world/buildings/buildingDetailsColumn.ts"
import { buildingIdColumn } from "#lib/db/world/buildings/buildingIdColumn.ts"
import { buildingsColumn } from "#lib/db/world/buildings/buildingsColumn.ts"
import { resourceIdColumn } from "#lib/db/world/resources/resourceIdColumn.ts"
import { shipIdColumn, shipIdsColumn } from "#lib/db/world/ships/shipIdColumn.ts"

function pgEnumify<TEnumLike extends string>(enumLike: Record<string, TEnumLike>): [TEnumLike, ...TEnumLike[]] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- This is trusted code
  return Object.values(enumLike) as [TEnumLike, ...TEnumLike[]]
}

export const gameStatusEnum = pgEnum("game_status", pgEnumify(GameStatus))
export const shipTypeEnum = pgEnum("ship_type", pgEnumify(ShipType))
export const navigationStateEnum = pgEnum("navigation_state", pgEnumify(NavigationStateType))
export const resourceTypeEnum = pgEnum("resource_type", pgEnumify(ResourceType))
export const buildingTypeEnum = pgEnum("building_type", pgEnumify(BuildingType))
export const orderTypeEnum = pgEnum("order_type", pgEnumify(OrderType))
export const turnStatusEnum = pgEnum("turn_status", pgEnumify(TurnStatus))
export const starPresetEnum = pgEnum("star_preset", pgEnumify(StarPreset))
export const planetPresetEnum = pgEnum("planet_preset", pgEnumify(PlanetPreset))
export const planetBiomeEnum = pgEnum("planet_biome", pgEnumify(PlanetBiome))
export const planetSizeEnum = pgEnum("planet_size", pgEnumify(PlanetSize))
export const playerColorEnum = pgEnum("player_color", pgEnumify(PlayerColor))

export const accountsTable = pgTable(
  "accounts",
  {
    id: accountIdColumn("id").primaryKey().defaultRandom(),
    authId: text("auth_id").notNull(),
    email: text("email"),
    alias: aliasColumn("alias").notNull(),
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
    credits: creditsColumn("credits"),
    isReady: boolean("is_ready").notNull().default(false),
    visibleShipIds: shipIdsColumn("visible_ship_ids").notNull(),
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
    turn: turnNumberColumn("turn").notNull(),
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
    turn: turnNumberColumn("turn").notNull(),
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
    preset: starPresetEnum("preset").notNull(),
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
    preset: planetPresetEnum("preset").notNull(),
    coordinates: text("coordinates").notNull(),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    biome: planetBiomeEnum("biome").notNull(),
    size: planetSizeEnum("size").notNull(),
    metalDensity: nonNegativeIntegerColumn("metal_density").notNull(),
    metalDeposit: nonNegativeIntegerColumn("metal_deposit").notNull(),
    area: positiveIntegerColumn("area").notNull(),
    areaMin: positiveIntegerColumn("area_min").notNull(),
    areaMax: positiveIntegerColumn("area_max").notNull(),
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

export const playerStarObservationsTable = pgTable(
  "player_star_observations",
  {
    gameId: gameIdColumn("game_id").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    starId: starIdColumn("star_id").notNull(),
    observedTurn: turnNumberColumn("observed_turn").notNull(),
    visibleAtObservation: boolean("visible_at_observation").notNull(),
    name: text("name").notNull(),
    preset: starPresetEnum("preset").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.playerId, table.starId] }),
    foreignKey({
      columns: [table.gameId, table.playerId],
      foreignColumns: [playersTable.gameId, playersTable.playerId],
      name: "player_star_observations_player_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.starId],
      foreignColumns: [starsTable.gameId, starsTable.id],
      name: "player_star_observations_star_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.observedTurn],
      foreignColumns: [turnsTable.gameId, turnsTable.turn],
      name: "player_star_observations_turn_fk",
    }),
  ],
)

export const playerPlanetObservationsTable = pgTable(
  "player_planet_observations",
  {
    gameId: gameIdColumn("game_id").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    observedTurn: turnNumberColumn("observed_turn").notNull(),
    visibleAtObservation: boolean("visible_at_observation").notNull(),
    name: planetNameColumn("name").notNull(),
    preset: planetPresetEnum("preset").notNull(),
    ownerPlayerId: playerIdColumn("owner_player_id"),
    biome: planetBiomeEnum("biome").notNull(),
    area: positiveIntegerColumn("area").notNull(),
    metalDensity: nonNegativeIntegerColumn("metal_density").notNull(),
    metalDeposit: nonNegativeIntegerColumn("metal_deposit").notNull(),
    buildings: buildingsColumn("buildings").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.playerId, table.planetId] }),
    foreignKey({
      columns: [table.gameId, table.playerId],
      foreignColumns: [playersTable.gameId, playersTable.playerId],
      name: "player_planet_observations_player_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.planetId],
      foreignColumns: [planetsTable.gameId, planetsTable.id],
      name: "player_planet_observations_planet_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.observedTurn],
      foreignColumns: [turnsTable.gameId, turnsTable.turn],
      name: "player_planet_observations_turn_fk",
    }),
    foreignKey({
      columns: [table.gameId, table.ownerPlayerId],
      foreignColumns: [playersTable.gameId, playersTable.playerId],
      name: "player_planet_observations_owner_fk",
    }),
  ],
)

export const buildingsTable = pgTable(
  "buildings",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: buildingIdColumn("id").notNull(),
    planetId: planetIdColumn("planet_id").notNull(),
    area: areaNumberColumn("area").notNull(),
    type: buildingTypeEnum("type").notNull(),
    details: buildingDetailsColumn("details").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    foreignKey({
      columns: [table.gameId, table.planetId],
      foreignColumns: [planetsTable.gameId, planetsTable.id],
    }).onDelete("cascade"),
    unique("buildings_planet_area_unique").on(table.gameId, table.planetId, table.area),
  ],
)

export const resourcesTable = pgTable(
  "resources",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: resourceIdColumn("id").notNull(),
    planetId: planetIdColumn("planet_id"),
    shipId: shipIdColumn("ship_id"),
    type: resourceTypeEnum("type").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    foreignKey({
      columns: [table.gameId, table.planetId],
      foreignColumns: [planetsTable.gameId, planetsTable.id],
    }).onDelete("cascade"),
    foreignKey({ columns: [table.gameId, table.shipId], foreignColumns: [shipsTable.gameId, shipsTable.id] }),
    check("resources_inventory", sql`num_nonnulls(${table.planetId}, ${table.shipId}) = 1`),
    index("resources_game_ship_idx").on(table.gameId, table.shipId),
    index("resources_game_planet_idx").on(table.gameId, table.planetId),
  ],
)

export const shipsTable = pgTable(
  "ships",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: shipIdColumn("id").notNull(),
    ownerPlayerId: playerIdColumn("owner_player_id").notNull(),
    type: shipTypeEnum("type").notNull(),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    departureSpeed: doublePrecision("departure_speed"),
    turnsTraveled: integer("turns_traveled"),
    turnsRequired: integer("turns_required"),
    navigation: navigationStateEnum("navigation").notNull(),
    atStarId: starIdColumn("at_star_id"),
    atPlanetId: planetIdColumn("at_planet_id"),
    originStarId: starIdColumn("origin_star_id"),
    originPlanetId: planetIdColumn("origin_planet_id"),
    destinationStarId: starIdColumn("destination_star_id"),
    destinationPlanetId: planetIdColumn("destination_planet_id"),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    foreignKey({ columns: [table.gameId, table.ownerPlayerId], foreignColumns: [playersTable.gameId, playersTable.playerId] }).onDelete(
      "cascade",
    ),
    foreignKey({ columns: [table.gameId, table.atStarId], foreignColumns: [starsTable.gameId, starsTable.id] }),
    foreignKey({ columns: [table.gameId, table.atPlanetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }),
    foreignKey({ columns: [table.gameId, table.originStarId], foreignColumns: [starsTable.gameId, starsTable.id] }),
    foreignKey({ columns: [table.gameId, table.originPlanetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }),
    foreignKey({ columns: [table.gameId, table.destinationStarId], foreignColumns: [starsTable.gameId, starsTable.id] }),
    foreignKey({ columns: [table.gameId, table.destinationPlanetId], foreignColumns: [planetsTable.gameId, planetsTable.id] }),
    check(
      "ships_navigation_bodies",
      sql`
      case ${table.navigation}
        when ${NavigationStateType.STATIONED} then num_nonnulls(${table.atStarId}, ${table.atPlanetId}) = 1
          and num_nonnulls(${table.departureSpeed}, ${table.turnsTraveled}, ${table.turnsRequired}, ${table.originStarId}, ${table.originPlanetId}, ${table.destinationStarId}, ${table.destinationPlanetId}) = 0
        when ${NavigationStateType.IN_TRANSIT} then num_nonnulls(${table.atStarId}, ${table.atPlanetId}) = 0
          and num_nonnulls(${table.originStarId}, ${table.originPlanetId}) = 1
          and num_nonnulls(${table.departureSpeed}, ${table.turnsTraveled}, ${table.turnsRequired}) = 3
          and num_nonnulls(${table.destinationStarId}, ${table.destinationPlanetId}) = 1
        else false
      end`.inlineParams(),
    ),
  ],
)

export const ordersTable = pgTable(
  "orders",
  {
    gameId: gameIdColumn("game_id").notNull(),
    id: orderIdColumn("id").notNull(),
    turn: turnNumberColumn("turn").notNull(),
    playerId: playerIdColumn("player_id").notNull(),
    type: orderTypeEnum("type").notNull(),
    cost: creditsColumn("cost").notNull(),
    details: orderDetailsColumn("details").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.id] }),
    foreignKey({
      columns: [table.gameId, table.turn],
      foreignColumns: [turnsTable.gameId, turnsTable.turn],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.gameId, table.playerId],
      foreignColumns: [playersTable.gameId, playersTable.playerId],
    }).onDelete("cascade"),
    index("orders_game_id_turn_player_id_idx").on(table.gameId, table.turn, table.playerId),
  ],
)
