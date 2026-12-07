import { Assert } from "@guillaume-docquier/tools-ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { LocatedItem } from "shared/domain/world/warehouse.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import type { ApiServer } from "./ApiServer.ts"
import { advanceTestTurn } from "./scoutPlanet.ts"
import { stockColony } from "./stockColony.ts"
// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the authenticated clients and individual cargo units from the live game.
export async function loadTransports(server: ApiServer, worker: TurnProcessor) {
  const farm = await stockColony(server, worker)
  const { owner, visitor, gameId, turn, target, homeShip, guestShip, warehouse, players } = farm
  const [a, b] = warehouse.items.filter((item) => item.ownerPlayerId !== null),
    [c, d] = warehouse.items.filter((item) => item.ownerPlayerId === null)
  Assert.isDefined(a)
  Assert.isDefined(b)
  Assert.isDefined(c)
  Assert.isDefined(d)
  const common = { action: "submit" as const, gameId, turn, planetId: target.id }
  await owner.client.gameplay.loadItems.mutate({ ...common, shipId: homeShip.id, itemIds: [a.id, b.id] })
  await visitor.client.gameplay.loadItems.mutate({ ...common, shipId: guestShip.id, itemIds: [c.id, d.id] })
  await advanceTestTurn(gameId, turn, players, worker)
  return { ...farm, turn: turn + 1, a: aboard(a, homeShip), b: aboard(b, homeShip), c: aboard(c, guestShip), d: aboard(d, guestShip) }
}

export function aboard(item: LocatedItem, ship: Pick<Ship, "id" | "ownerPlayerId">): LocatedItem {
  return { ...item, ownerPlayerId: ship.ownerPlayerId, location: { kind: "cargo", shipId: ship.id } }
}
