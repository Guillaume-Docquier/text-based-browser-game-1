import { Assert } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import type { ResourceView } from "#api/types.ts"
import type { Database } from "#lib/db/createDb.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import type { ApiServer } from "#testing/ApiServer.ts"
import type { SubmitOrderCommand } from "../submitOrder/submitOrder.command.ts"
import { homePlanet } from "./homePlanet.ts"
import { startGameWithTurnProcessor } from "./startGame.ts"

type CargoGame = {
  gameId: GameId
  owner: AuthenticatedApiClient
  visitor: AuthenticatedApiClient
  advanceToTurn: (nextTurn: number) => Promise<void>
  transport: InventoryRef
  visitingShip: InventoryRef
  inventory: ResourceView[]
  first: ResourceView
  second: ResourceView
  loadScout: Extract<SubmitOrderCommand, { type: typeof OrderType.TRANSFER_CARGO }>
}

export async function startCargoGame(server: ApiServer, db: Database): Promise<CargoGame> {
  const alice = await server.createClient({ authenticated: true })
  const bob = await server.createClient({ authenticated: true })
  const { gameId, advanceToTurn } = await startGameWithTurnProcessor(db, 4, alice, bob)
  const initial = await alice.client.gameplay.getWorldView.query({ gameId })
  const target = initial.galaxy.systems.flatMap((system) => system.planets).find((planet) => planet.coordinates === "53:29:25")
  Assert.isDefined(target)
  const [owner, visitor] = target.state === ObservationState.VISIBLE ? [alice, bob] : [bob, alice]
  const api = owner.client.gameplay
  const observer = visitor.client.gameplay
  const start = await api.getWorldView.query({ gameId })
  const home = homePlanet(start)
  const transport = start.ships.find((ship) => ship.ownerPlayerId === start.player.id)
  Assert.isDefined(transport)
  const build = { gameId, type: OrderType.BUILD_STRUCTURE, planetId: home.id, area: 3 }
  await api.submitOrder.mutate({ ...build, turn: 1, buildingType: BuildingType.SHIPYARD })
  await advanceToTurn(2)

  const yard = (await api.getWorldView.query({ gameId })).buildings.find((building) => building.type === BuildingType.SHIPYARD)
  Assert.isDefined(yard)
  const makeShip = { gameId, type: OrderType.BUILD_SHIP, shipyardId: yard.id }
  await api.submitOrder.mutate({ ...makeShip, turn: 2, shipType: ShipType.COLONY })
  await advanceToTurn(3)

  const colony = (await api.getWorldView.query({ gameId })).ships.find((ship) => ship.type === ShipType.COLONY)
  Assert.isDefined(colony)
  const move = { gameId, type: OrderType.MOVE_SHIP, destination: BodyRef.planet({ planetId: target.id }) }
  await api.submitOrder.mutate({ ...move, turn: 3, shipId: colony.id })
  await api.submitOrder.mutate({ ...makeShip, turn: 3, shipType: ShipType.SCOUT })
  await advanceToTurn(4)
  await api.submitOrder.mutate({ gameId, turn: 4, type: OrderType.CLAIM_PLANET, shipId: colony.id })
  await advanceToTurn(5)

  const scout = (await api.getWorldView.query({ gameId })).ships.find((ship) => ship.type === ShipType.SCOUT)
  Assert.isDefined(scout)
  await api.submitOrder.mutate({ ...build, turn: 5, planetId: target.id, area: 2, buildingType: BuildingType.MINE })
  await api.submitOrder.mutate({ ...move, turn: 5, shipId: scout.id })
  await api.submitOrder.mutate({ ...move, turn: 5, shipId: transport.id })

  const other = await observer.getWorldView.query({ gameId })
  const visiting = other.ships.find((ship) => ship.ownerPlayerId === other.player.id)
  Assert.isDefined(visiting)
  await observer.submitOrder.mutate({ ...move, turn: 5, shipId: visiting.id })

  await advanceToTurn(7)

  const { inventory } = await api.getWorldView.query({ gameId })
  const [first, second] = inventory
  Assert.isDefined(first)
  Assert.isDefined(second)

  return {
    gameId,
    owner,
    visitor,
    advanceToTurn,
    transport: InventoryRef.ship({ shipId: transport.id }),
    visitingShip: InventoryRef.ship({ shipId: visiting.id }),
    inventory,
    first,
    second,
    loadScout: {
      gameId,
      turn: TurnNumber.create(7),
      type: OrderType.TRANSFER_CARGO,
      from: InventoryRef.planet({ planetId: target.id }),
      to: InventoryRef.ship({ shipId: scout.id }),
      resourceIds: [first.id],
    },
  }
}
