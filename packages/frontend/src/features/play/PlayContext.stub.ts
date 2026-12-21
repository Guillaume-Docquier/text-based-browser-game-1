import type { Galaxy, KnownPlanet, KnownStar, Ship, StarSystem, UnknownPlanet, UnknownStar } from "@api-types"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { createGalaxyStub } from "shared/domain/world/Galaxy.stub.ts"
import type { Planet } from "shared/domain/world/planets/Planet.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import type { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { CreditRules } from "shared/game-rules/credits/CreditRules.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import type { PlayGameData } from "./PlayContext.tsx"

export function createPlayGameContextStub({ galaxy = { systems: [] } }: { galaxy?: Galaxy } = {}): PlayGameData {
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
    playerView: {
      gameId,
      player: { id: player.id, color: player.color, credits: CreditRules.STARTING_BALANCE },
      opponents: {},
      buildings: [],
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

export function visibleGalaxy(galaxy: ReturnType<typeof createGalaxyStub>, observedTurn = TurnNumber.create(1)): Galaxy {
  return { systems: galaxy.systems.map((system) => visibleSystem(system, observedTurn)) }
}

export function visibleSystem({ star, planets }: ReturnType<typeof createStarSystemStub>, observedTurn = TurnNumber.create(1)): StarSystem {
  return {
    star: visibleStar(star, observedTurn),
    planets: planets.map((planet) => visiblePlanet(planet, star.id, observedTurn)),
  }
}

export function visiblePlanet(planet: Planet, starId: StarId, observedTurn = TurnNumber.create(1)): KnownPlanet {
  return { ...planet, starId, state: ObservationState.VISIBLE, observedTurn }
}

export function visibleStar(star: Star, observedTurn = TurnNumber.create(1)): KnownStar {
  return { ...star, state: ObservationState.VISIBLE, observedTurn }
}

export function unknownPlanet({ id, coordinates, x, y, size, areaMin, areaMax }: Planet, starId: StarId): UnknownPlanet {
  return { id, coordinates, x, y, size, areaMin, areaMax, starId, state: ObservationState.UNKNOWN }
}

export function unknownStar({ id, coordinates, x, y }: Star): UnknownStar {
  return { id, coordinates, x, y, state: ObservationState.UNKNOWN }
}

export function passingShip(ship: Ship, orientationDegrees: number): Ship {
  return { ...ship, navigation: { type: NavigationStateType.IN_TRANSIT, orientationDegrees } }
}
