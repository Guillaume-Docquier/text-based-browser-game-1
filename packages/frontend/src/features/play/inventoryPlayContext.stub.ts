import type { GameDetails, PrivatePlanningState } from "@api-types"
import type { Building } from "shared/domain/world/buildings/Building.ts"
import { ShipIdSchema, ShipType, type ShipId } from "shared/domain/world/ships/Ship.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createLocatedMetalStub } from "shared/domain/world/warehouse.stub.ts"
import type { Order } from "shared/game-rules/Order.ts"
import { OrderIdSchema } from "shared/game-rules/Order.ts"
import { inspectShip } from "shared/game-rules/shipDefinitions.ts"
import { observedPlanetStub } from "./observation.stub.ts"
import { createPlayGameContextStub } from "./PlayContext.stub.ts"
import type { PlayGameData } from "./PlayContext.tsx"

export function createInventoryPlayContextStub(): {
  owner: GameDetails["players"][number]
  planet: ReturnType<typeof observedPlanetStub>
  shipId: ShipId
  items: Array<ReturnType<typeof createLocatedMetalStub>>
  cargo: Array<ReturnType<typeof createLocatedMetalStub>>
  snapshot: (orders?: Array<{ id: string; payload: Order }>) => PrivatePlanningState
  data: PlayGameData
} {
  const context = createPlayGameContextStub()
  const owner = context.gameDetails.players[0]
  const planet = observedPlanetStub({ id: "atlas", name: "Atlas", ownerPlayerId: owner.id })
  const shipId = ShipIdSchema.parse("T-01")
  const items = ["first", "second", "third", "fourth", "fifth"].map((id) => createLocatedMetalStub(id, planet.id, owner.id))
  const cargo = [createLocatedMetalStub("aboard", planet.id, owner.id, { location: { kind: "cargo", shipId } })]
  const turn = 2
  const scope = { gameId: context.playerView.gameId, turn, playerId: owner.id }
  const buildings: Building[] = []
  const playerView = {
    ...context.playerView,
    turn,
    galaxy: { systems: [{ star: createStarStub(), planets: [planet] }] },
    buildings,
    ships: [
      {
        ...inspectShip(
          ShipType.TRANSPORT,
          cargo.map((item) => item.mass),
        ),
        id: shipId,
        ownerPlayerId: owner.id,
        planetId: planet.id,
        starId: null,
        trip: null,
        position: null,
        cargo,
      },
    ],
    warehouses: { sun: { items: [] }, colonies: [{ planetId: planet.id, items }] },
  }
  function snapshot(orders: Array<{ id: string; payload: Order }> = []): PrivatePlanningState {
    return {
      ...scope,
      orders: orders.map(({ id, payload }) => ({ ...scope, id: OrderIdSchema.parse(id), payload })),
      settings: { mineOutputs: [] },
    }
  }
  return {
    owner,
    planet,
    shipId,
    items,
    cargo,
    snapshot,
    data: {
      ...context,
      playerView,
      turnState: { ...context.turnState, turn, turnEndsAt: new Date(Date.now() + 3_600_000).toISOString() },
      privatePlanning: snapshot(),
    },
  }
}
