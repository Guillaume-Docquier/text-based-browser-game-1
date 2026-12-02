import type { PlayerView, TurnState } from "@api-types"
import { useQuery } from "@tanstack/react-query"
import { useEffect } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { useBackendApiClient } from "@/lib/api/BackendApiClientContext.tsx"
import { protectAgainstInvalidationMeta } from "./queryInvalidation.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let tRPC and TanStack Query inference do the work
export function usePlayerViewQuery(gameId: GameId, live: TurnState | undefined) {
  const backendApiClient = useBackendApiClient()

  const query = useQuery(
    backendApiClient.gameplay.getPlayerView.queryOptions(
      { gameId },
      {
        staleTime: Infinity,
        meta: protectAgainstInvalidationMeta,
      },
    ),
  )

  const { refetch, fetchStatus } = query
  const needsRefresh = query.isSuccess && live !== undefined && needsWorldUpdate(query.data, live)
  useEffect(() => {
    if (needsRefresh && fetchStatus === "idle") {
      void refetch({ cancelRefetch: false })
    }
  }, [needsRefresh, fetchStatus, refetch])

  return query
}

function needsWorldUpdate(world: PlayerView, live: TurnState): boolean {
  const newerTurn = live.turn !== null && (world.turn === null || world.turn < live.turn)
  const matchEnded = live.turnStatus === TurnStatus.COMPLETED && world.ending === null
  return newerTurn || matchEnded
}
