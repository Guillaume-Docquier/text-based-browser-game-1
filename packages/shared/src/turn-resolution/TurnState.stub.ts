import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { OrderIdSchema, type AcceptedOrder, type Order } from "#shared/domain/orders/Order.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipSchema, type ShipId, type ShipType } from "#shared/domain/world/ships/Ship.ts"
import type { TravelRoute } from "#shared/domain/world/ships/travel.ts"
import { createLocatedMetalStub } from "#shared/domain/world/warehouse.stub.ts"
import type { TurnState } from "./TurnState.ts"

export function createTurnStateStub(overrides: Partial<TurnState> = {}): TurnState {
  return {
    gameId: GameIdSchema.parse(1),
    turn: 1,
    players: [],
    planets: [],
    buildings: [],
    orders: [],
    ships: [],
    items: [],
    bodies: [],
    settings: { mineOutputs: [] },
    swarmTarget: 12,
    ...overrides,
  }
}

export function acceptedOrder(playerId: PlayerId, turn: number, ordinal: number, payload: Order): AcceptedOrder {
  return {
    id: OrderIdSchema.parse("00000000-0000-4000-8000-" + String(ordinal).padStart(12, "0")),
    gameId: GameIdSchema.parse(1),
    turn,
    playerId,
    payload,
  }
}

type Journey = { shipId: ShipId; playerId: PlayerId; route: TravelRoute; completedTurns: number; cargoIds: ItemId[]; type?: ShipType }
export function arrangeJourneys(
  turn: number,
  journeys: readonly Journey[],
): Pick<TurnState, "turn" | "ships" | "orders" | "items" | "bodies"> {
  const ships = journeys.map(({ shipId, playerId, route, completedTurns, type }) =>
    ShipSchema.parse({
      id: shipId,
      ownerPlayerId: playerId,
      type: type ?? "TRANSPORT",
      planetId: completedTurns === 0 && route.origin.kind === "planet" ? route.origin.id : null,
      starId: completedTurns === 0 && route.origin.kind === "star" ? route.origin.id : null,
      trip: completedTurns === 0 ? null : { route, completedTurns },
    }),
  )
  const orders = journeys.flatMap(({ shipId, playerId, completedTurns, route }, i) =>
    completedTurns === 0
      ? [
          acceptedOrder(playerId, turn, i + 1, {
            type: "movement",
            shipId,
            destination: { kind: route.destination.kind, id: route.destination.id },
          }),
        ]
      : [],
  )
  const items = journeys.flatMap(({ cargoIds, shipId, playerId }) =>
    cargoIds.map((id) => createLocatedMetalStub(id, PlanetIdSchema.parse("origin"), playerId, { location: { kind: "cargo", shipId } })),
  )
  return { turn, ships, orders, items, bodies: journeys.flatMap(({ route }) => [route.origin, route.destination]) }
}
