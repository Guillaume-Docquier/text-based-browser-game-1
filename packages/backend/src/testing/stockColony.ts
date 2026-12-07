import { Assert } from "@guillaume-docquier/tools-ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import type { ApiServer } from "./ApiServer.ts"
import { establishMine } from "./establishMine.ts"
import { flyTo } from "./scoutPlanet.ts"
// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the authenticated clients and branded IDs from the match.
export async function stockColony(server: ApiServer, worker: TurnProcessor) {
  const farm = await establishMine(server, worker)
  const { owner, visitor, gameId, target, mine } = farm,
    players = [owner, visitor]
  const destination = { kind: "planet" as const, id: target.id }
  const arrived = await flyTo({ gameId, worker, owner, players, destination })
  await owner.client.gameplay.setMineOutput.mutate({ gameId, turn: arrived, mineId: mine.id, output: "public" })
  const turn = await flyTo({ gameId, worker, owner: visitor, players, destination })
  const read = owner.client.gameplay.getPlayerView.query,
    view = await read({ gameId })
  const warehouse = view.warehouses.colonies.find((c) => c.planetId === target.id)
  const homeShip = view.ships.find((s) => s.ownerPlayerId === view.player.id && s.planetId === target.id)
  const guestShip = view.ships.find((s) => s.ownerPlayerId !== view.player.id && s.planetId === target.id)
  Assert.isDefined(warehouse)
  Assert.isDefined(homeShip)
  Assert.isDefined(guestShip)
  return { ...farm, turn, warehouse, homeShip, guestShip, players, view }
}
