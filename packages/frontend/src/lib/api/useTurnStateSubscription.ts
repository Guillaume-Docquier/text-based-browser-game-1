import type { TurnState } from "@api-types"
import { useSubscription } from "@trpc/tanstack-react-query"
import { useState } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC infer the subscription error.
export function useTurnStateSubscription(gameId: GameId) {
  const api = useBackendApiClient()
  const [data, setData] = useState<TurnState>()
  const subscription = useSubscription(
    api.gameplay.turnState.subscriptionOptions(
      { gameId },
      {
        onData: (next) => {
          setData((previous) =>
            previous !== undefined && (previous.turnStatus === TurnStatus.COMPLETED || (next.turn ?? 0) < (previous.turn ?? 0))
              ? previous
              : next,
          )
        },
      },
    ),
  )
  return { ...subscription, data }
}
