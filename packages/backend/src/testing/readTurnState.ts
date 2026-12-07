import type { TRPCClient } from "@trpc/client"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TrpcRouter, TurnState } from "#api/types.ts"
import { subscriptionReader } from "./subscriptionReader.ts"

export async function readTurnState(client: TRPCClient<TrpcRouter>, gameId: GameId): Promise<TurnState> {
  using stream = subscribeToTurnState(client, gameId)
  return await stream.next()
}

export function subscribeToTurnState(client: TRPCClient<TrpcRouter>, gameId: GameId): Disposable & { next: () => Promise<TurnState> } {
  return subscriptionReader((observer) => client.gameplay.turnState.subscribe({ gameId }, observer))
}
