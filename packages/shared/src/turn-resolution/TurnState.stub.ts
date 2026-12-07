import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import type { TurnState } from "./TurnState.ts"

export function createTurnStateStub(overrides: Partial<TurnState> = {}): TurnState {
  return {
    gameId: GameIdSchema.parse(1),
    turn: 1,
    players: [],
    planets: [],
    buildings: [],
    shipbuildOrders: [],
    constructionOrders: [],
    claims: [],
    shipMoves: [],
    logistics: { items: [], orders: [], ships: [], buildings: [] },
    mines: [],
    ...overrides,
  }
}
