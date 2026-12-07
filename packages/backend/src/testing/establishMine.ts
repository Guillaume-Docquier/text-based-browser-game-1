import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import type { ApiServer } from "./ApiServer.ts"
import { advanceTestTurn } from "./scoutPlanet.ts"
// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer authenticated clients and entity IDs from the live match.
export async function establishMine(server: ApiServer, worker: TurnProcessor) {
  const alice = await server.createClient({ authenticated: true }),
    bob = await server.createClient({ authenticated: true })
  const { createdGameId: gameId } = await alice.client.games.create.mutate({
    configuration: createGameConfigurationStub({ mapGenerationSeed: 2, nbSeats: 2 }),
  })
  await bob.client.games.join.mutate({ gameId })
  await alice.client.games.startGame.mutate({ gameId })
  const initial = await alice.client.gameplay.getPlayerView.query({ gameId })
  const home = initial.galaxy.systems.flatMap((s) => s.planets).find((p) => p.coordinates === "43:68:30")
  Assert.isDefined(home)
  const [owner, visitor] = home.ownerPlayerId === initial.player.id ? ([alice, bob] as const) : ([bob, alice] as const)
  const visitorState = await visitor.client.gameplay.getPlayerView.query({ gameId })
  const visitorHome = visitorState.galaxy.systems.flatMap((s) => s.planets).find((p) => p.ownerPlayerId === visitorState.player.id)
  Assert.isDefined(visitorHome)
  const state = await owner.client.gameplay.getPlayerView.query({ gameId })
  const target = state.galaxy.systems.flatMap((s) => s.planets).find((p) => p.coordinates === "43:69:40")
  const yard = state.buildings.find((b) => b.planetId === home.id && b.type === "SHIPYARD")
  Assert.isDefined(target)
  Assert.isDefined(yard)
  await owner.client.gameplay.submitOrder.mutate({
    gameId,
    turn: 1,
    payload: { type: "shipbuilding", buildingId: yard.id, shipType: "COLONY_SHIP" },
  })
  await advanceTestTurn(gameId, 1, [owner, visitor], worker)
  const ship = (await owner.client.gameplay.getPlayerView.query({ gameId })).ships.find((s) => s.type === "COLONY_SHIP")
  Assert.isDefined(ship)
  await owner.client.gameplay.submitOrder.mutate({
    gameId,
    turn: 2,
    payload: { type: "movement", shipId: ship.id, destination: { kind: "planet", id: target.id } },
  })
  await advanceTestTurn(gameId, 2, [owner, visitor], worker)
  await owner.client.gameplay.submitOrder.mutate({ gameId, turn: 3, payload: { type: "colonization", shipId: ship.id } })
  await advanceTestTurn(gameId, 3, [owner, visitor], worker)
  const colony = await owner.client.gameplay.getPlayerView.query({ gameId })
  const center = colony.buildings.find((b) => b.planetId === target.id && b.type === "COMMAND_CENTER")
  Assert.isDefined(center)
  await owner.client.gameplay.submitOrder.mutate({
    gameId,
    turn: 4,
    payload: { type: "construction", buildingType: "MINE", site: 1, buildingId: center.id },
  })
  await advanceTestTurn(gameId, 4, [owner, visitor], worker)
  const built = await owner.client.gameplay.getPlayerView.query({ gameId })
  const mine = built.buildings.find((b) => b.planetId === target.id && b.type === "MINE")
  Assert.isDefined(mine)
  return { owner, visitor, gameId, center, mine, target, visitorHome }
}
