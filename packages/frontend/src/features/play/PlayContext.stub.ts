import type { GalaxyView, KnownPlanetView, KnownStarView, ShipView, StarSystemView, UnknownPlanetView, UnknownStarView } from "@api-types"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { createGalaxyStub } from "shared/domain/world/Galaxy.stub.ts"
import type { Planet } from "shared/domain/world/planets/Planet.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { CreditRules } from "shared/game-rules/credits/CreditRules.ts"
import type { PlayGameData } from "./PlayContext.tsx"

export function createPlayGameContextStub({ galaxy = { systems: [] } }: { galaxy?: GalaxyView } = {}): PlayGameData {
  const gameId = GameIdSchema.parse(1)
  const turn = TurnNumber.create(1)
  const player = createPlayerStub()
  return {
    ordersForTurn: { turn, orders: [] },
    gameDetails: {
      id: gameId,
      configuration: { name: "Story game", nbSeats: 1, turnIntervalSeconds: 3600 },
      createdAt: "2026-01-01T00:00:00Z",
      startedAt: "2026-01-01T00:00:00Z",
      endedAt: null,
      creator: player,
      players: [player],
      status: GameStatus.IN_PROGRESS,
      canJoin: false,
      canLeave: false,
      canStart: false,
      canOpen: true,
    },
    worldView: {
      gameId,
      player: { id: player.id, color: player.color, credits: CreditRules.STARTING_BALANCE },
      opponents: {},
      buildings: [],
      inventory: [],
      ships: [],
      galaxy,
      turn,
    },
    turnState: {
      turn,
      readinessByPlayerId: { [player.id]: false },
      turnStatus: TurnStatus.COLLECTING_ACTIONS,
      turnEndsAt: "2026-01-01T01:00:00Z",
    },
  }
}

export function visibleGalaxy(galaxy: ReturnType<typeof createGalaxyStub>, observedTurn = TurnNumber.create(1)): GalaxyView {
  return { systems: galaxy.systems.map((system) => visibleSystem(system, observedTurn)) }
}

export function visibleSystem(
  { star, planets }: ReturnType<typeof createStarSystemStub>,
  observedTurn = TurnNumber.create(1),
): StarSystemView {
  return {
    star: visibleStar(star, observedTurn),
    planets: planets.map((planet) => visiblePlanet(planet, observedTurn)),
  }
}

export function visiblePlanet(planet: Planet, observedTurn = TurnNumber.create(1)): KnownPlanetView {
  return { ...planet, state: ObservationState.VISIBLE, observedTurn }
}

export function visibleStar(star: Star, observedTurn = TurnNumber.create(1)): KnownStarView {
  return { ...star, state: ObservationState.VISIBLE, observedTurn }
}

export function unknownPlanet({ id, coordinates, x, y, size, areaMin, areaMax }: Planet): UnknownPlanetView {
  return { id, coordinates, x, y, size, areaMin, areaMax, state: ObservationState.UNKNOWN }
}

export function unknownStar({ id, coordinates, x, y }: Star): UnknownStarView {
  return { id, coordinates, x, y, state: ObservationState.UNKNOWN }
}

export function createShipViewStub(options: Parameters<typeof createShipStub>[0]): ShipView & Ship {
  const ship = createShipStub(options)
  const { navigation } = ship
  return {
    ...ship,
    navigation: navigation.type === NavigationStateType.STATIONED ? navigation : { ...navigation, visibility: "full" },
  }
}

export function passingShip(ship: ShipView, orientationDegrees: number): ShipView {
  return { ...ship, navigation: { type: NavigationStateType.IN_TRANSIT, visibility: "limited", orientationDegrees } }
}
