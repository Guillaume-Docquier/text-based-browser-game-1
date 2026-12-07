import { Assert } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { BodyRef } from "shared/domain/world/ships/travel.ts"
import type { TurnProcessor } from "#turn-processing/TurnProcessor.ts"
import type { AuthenticatedApiClient } from "./ApiClient.ts"

export async function advanceTestTurn(
  gameId: GameId,
  turn: number,
  players: readonly AuthenticatedApiClient[],
  worker: TurnProcessor,
): Promise<void> {
  for (const player of players) {
    await player.client.gameplay.updateReadiness.mutate({ gameId, turn, isReady: true })
  }
  Assert.isTrue((await worker.processNextDueTurn()) === "processed")
}
export async function flyTo({
  gameId,
  owner,
  players,
  worker,
  destination,
}: {
  gameId: GameId
  owner: AuthenticatedApiClient
  players: readonly AuthenticatedApiClient[]
  worker: TurnProcessor
  destination: BodyRef
}): Promise<number> {
  const view = await owner.client.gameplay.getPlayerView.query({ gameId })
  Assert.isTrue(view.turn !== null)
  const ship = view.ships.find((s) => s.ownerPlayerId === view.player.id)
  Assert.isDefined(ship)
  await owner.client.gameplay.submitOrder.mutate({ gameId, turn: view.turn, payload: { type: "movement", shipId: ship.id, destination } })
  await advanceTestTurn(gameId, view.turn, players, worker)
  const next = await owner.client.gameplay.getPlayerView.query({ gameId })
  const traveling = next.ships.find((s) => s.id === ship.id)
  Assert.isDefined(traveling)
  const duration = traveling.trip?.route.turns ?? 1
  for (let step = 1; step < duration; step++) {
    await advanceTestTurn(gameId, view.turn + step, players, worker)
  }
  return view.turn + duration
}
