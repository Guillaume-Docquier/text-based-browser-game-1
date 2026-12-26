import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { GameId } from "#shared/domain/games/GameId.ts"
import type { GameState } from "#shared/domain/games/GameState.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"

export function createGameStateStub(overrides?: Partial<UnbrandedProperties<GameState>>): GameState {
  return {
    ships: [],
    stars: [],
    players: [],
    planets: [],
    buildings: [],
    inventory: [],
    orders: [],
    ...overrides,
    gameId: GameId.create(overrides?.gameId ?? 1),
    turn: TurnNumber.create(overrides?.turn ?? 1),
  }
}
