import type { PrivatePlanningState } from "@api-types"
import { skipToken } from "@tanstack/react-query"
import { useSubscription } from "@trpc/tanstack-react-query"
import { useState } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC infer the subscription result.
export function usePrivatePlanningSubscription(gameId: GameId, playerId: PlayerId, turn: number | null) {
  const api = useBackendApiClient()
  const [snapshot, setSnapshot] = useState<PrivatePlanningState>()
  const subscription = useSubscription(
    api.gameplay.privatePlanningState.subscriptionOptions(turn === null ? skipToken : { gameId, turn }, {
      onData: (incoming) => {
        if (incoming.gameId === gameId && incoming.playerId === playerId && incoming.turn === turn) {
          setSnapshot(incoming)
        }
      },
    }),
  )
  return {
    ...subscription,
    data: snapshot?.gameId === gameId && snapshot.playerId === playerId && snapshot.turn === turn ? snapshot : undefined,
  }
}
