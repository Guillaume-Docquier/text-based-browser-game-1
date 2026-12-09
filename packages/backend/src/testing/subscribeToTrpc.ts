import { Assert } from "@guillaume-docquier/tools-ts"
import type { TRPCClient } from "@trpc/client"
import type { GameId } from "shared/domain/games/GameId.ts"
// CONSTRAINT: We import from #api/types.ts because we need the Zod output type, which is slightly different from the input type.
import type { OrdersForTurn, TrpcRouter, TurnState } from "#api/types.ts"

export async function readTurnState(client: TRPCClient<TrpcRouter>, gameId: GameId): Promise<TurnState> {
  using stream = subscribeToTurnState(client, gameId)
  return await stream.next()
}

export function subscribeToTurnState(client: TRPCClient<TrpcRouter>, gameId: GameId): Disposable & { next: () => Promise<TurnState> } {
  return subscribeToSnapshots<TurnState>((handlers) => client.gameplay.turnState.subscribe({ gameId }, handlers))
}

export async function readOrders(client: TRPCClient<TrpcRouter>, gameId: GameId): Promise<OrdersForTurn> {
  using stream = subscribeToOrders(client, gameId)
  return await stream.next()
}

export function subscribeToOrders(client: TRPCClient<TrpcRouter>, gameId: GameId): Disposable & { next: () => Promise<OrdersForTurn> } {
  return subscribeToSnapshots<OrdersForTurn>((handlers) => client.gameplay.orders.subscribe({ gameId }, handlers))
}

function subscribeToSnapshots<T>(
  subscribe: (handlers: { onData: (snapshot: T) => void; onError: (error: unknown) => void }) => { unsubscribe: () => void },
): Disposable & { next: () => Promise<T> } {
  let subscription: { unsubscribe: () => void }
  const snapshots = new ReadableStream<T>({
    start(controller): void {
      subscription = subscribe({
        onData: (snapshot) => {
          controller.enqueue(snapshot)
        },
        onError: (error) => {
          controller.error(error)
        },
      })
    },
  })
  const reader = snapshots.getReader()
  return {
    next: async (): Promise<T> => {
      const snapshot = await reader.read()
      Assert.isDefined(snapshot.value)
      return snapshot.value
    },
    [Symbol.dispose](): void {
      subscription.unsubscribe()
    },
  }
}
