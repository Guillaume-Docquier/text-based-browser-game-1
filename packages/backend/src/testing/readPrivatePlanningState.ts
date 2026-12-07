import type { TRPCClient } from "@trpc/client"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PrivatePlanningState, TrpcRouter } from "#api/types.ts"
import { subscriptionReader, type SubscriptionReader } from "./subscriptionReader.ts"

type Turn = { gameId: GameId; turn: number }

export function subscribeToPrivatePlanningState(client: TRPCClient<TrpcRouter>, target: Turn): SubscriptionReader<PrivatePlanningState> {
  return subscriptionReader((observer) => client.gameplay.privatePlanningState.subscribe(target, observer))
}

export async function readPrivatePlanningState(client: TRPCClient<TrpcRouter>, target: Turn): Promise<PrivatePlanningState> {
  using stream = subscribeToPrivatePlanningState(client, target)
  return await stream.next()
}
