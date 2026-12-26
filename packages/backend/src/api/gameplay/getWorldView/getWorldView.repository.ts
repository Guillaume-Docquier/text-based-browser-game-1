import { Assert } from "@guillaume-docquier/tools-ts"
import { and, desc, eq, inArray, ne } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Resource } from "shared/domain/world/resources/Resource.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { ShipId } from "shared/domain/world/ships/ShipId.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { ObservationRules } from "shared/game-rules/observations/ObservationRules.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import {
  resourcesTable,
  planetsTable,
  playerPlanetObservationsTable,
  playersTable,
  playerStarObservationsTable,
  starsTable,
  turnsTable,
} from "#lib/db/schema.ts"
import { getManyShipsById } from "#lib/db/world/ships/gameShips.ts"
import type { BuildingView } from "./BuildingView.ts"
import type { PlanetView } from "./PlanetView.ts"
import type { OpponentView, PlayerView } from "./PlayerView.ts"
import type { StarView } from "./StarView.ts"

export type PlanetViewWithContext = {
  starId: StarId
  planet: PlanetView
  buildings: readonly BuildingView[]
}

export class GetWorldViewRepository {
  public async getCurrentTurn(gameId: GameId, tx: Transaction): Promise<TurnNumber | undefined> {
    const [current] = await tx
      .select({ turn: turnsTable.turn })
      .from(turnsTable)
      .where(eq(turnsTable.gameId, gameId))
      .orderBy(desc(turnsTable.turn))
      .limit(1)

    return current?.turn
  }

  public async getPlayer(
    { gameId, playerId }: { gameId: GameId; playerId: PlayerId },
    tx: Transaction,
  ): Promise<{ player: PlayerView; visibleShipIds: readonly ShipId[] }> {
    const [row] = await tx
      .select({
        id: playersTable.playerId,
        color: playersTable.color,
        credits: playersTable.credits,
        visibleShipIds: playersTable.visibleShipIds,
      })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))

    Assert.isDefined(row)
    Assert.isDefined(row.credits)
    return {
      player: { id: row.id, color: row.color, credits: row.credits },
      visibleShipIds: row.visibleShipIds,
    }
  }

  public async getOpponents(
    { gameId, playerId }: { gameId: GameId; playerId: PlayerId },
    tx: Transaction,
  ): Promise<Record<PlayerId, OpponentView>> {
    const opponents = await tx
      .select({ id: playersTable.playerId, color: playersTable.color })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, gameId), ne(playersTable.playerId, playerId)))

    return Object.fromEntries(opponents.map((opponent) => [opponent.id, opponent]))
  }

  public async getStarViews(
    { gameId, playerId, turn }: { gameId: GameId; playerId: PlayerId; turn: TurnNumber },
    tx: Transaction,
  ): Promise<StarView[]> {
    const starObservations = playerStarObservationsTable
    const rows = await tx
      .select({
        star: { id: starsTable.id, coordinates: starsTable.coordinates, x: starsTable.x, y: starsTable.y },
        observation: starObservations,
      })
      .from(starsTable)
      .leftJoin(
        starObservations,
        and(
          eq(starObservations.gameId, starsTable.gameId),
          eq(starObservations.playerId, playerId),
          eq(starObservations.starId, starsTable.id),
        ),
      )
      .where(eq(starsTable.gameId, gameId))
      .orderBy(starsTable.id)

    return rows.map(({ star, observation }) => {
      const state = ObservationRules.state(observation, turn)
      if (state === ObservationState.UNKNOWN) {
        return { ...star, state }
      }

      Assert.isDefined(observation)
      const { observedTurn, name, preset } = observation
      return { ...star, state, observedTurn, name, preset }
    })
  }

  public async getPlanetViews(
    { gameId, playerId, turn }: { gameId: GameId; playerId: PlayerId; turn: TurnNumber },
    tx: Transaction,
  ): Promise<PlanetViewWithContext[]> {
    const planetObservations = playerPlanetObservationsTable
    const rows = await tx
      .select({
        starId: planetsTable.starId,
        planet: {
          id: planetsTable.id,
          coordinates: planetsTable.coordinates,
          x: planetsTable.x,
          y: planetsTable.y,
          size: planetsTable.size,
          areaMin: planetsTable.areaMin,
          areaMax: planetsTable.areaMax,
        },
        observation: planetObservations,
      })
      .from(planetsTable)
      .leftJoin(
        planetObservations,
        and(
          eq(planetObservations.gameId, planetsTable.gameId),
          eq(planetObservations.playerId, playerId),
          eq(planetObservations.planetId, planetsTable.id),
        ),
      )
      .where(eq(planetsTable.gameId, gameId))
      .orderBy(planetsTable.id)

    return rows.map(({ starId, planet, observation }) => {
      const state = ObservationRules.state(observation, turn)
      if (state === ObservationState.UNKNOWN) {
        return { starId, planet: { ...planet, state }, buildings: [] }
      }

      Assert.isDefined(observation)
      const { observedTurn, name, preset, ownerPlayerId, biome, area, metalDensity, metalDeposit, buildings } = observation
      return {
        starId,
        planet: { ...planet, state, observedTurn, name, preset, ownerPlayerId, biome, area, metalDensity, metalDeposit },
        buildings,
      }
    })
  }

  public async getInventory(gameId: GameId, visiblePlanets: PlanetId[], tx: Transaction): Promise<Resource[]> {
    return await tx
      .select({ id: resourcesTable.id, type: resourcesTable.type, planetId: resourcesTable.planetId })
      .from(resourcesTable)
      .where(and(eq(resourcesTable.gameId, gameId), inArray(resourcesTable.planetId, visiblePlanets)))
      .orderBy(resourcesTable.id)
  }

  public async getShips({ gameId, shipIds }: { gameId: GameId; shipIds: readonly ShipId[] }, tx: Transaction): Promise<Ship[]> {
    return await getManyShipsById(gameId, shipIds, tx)
  }
}
