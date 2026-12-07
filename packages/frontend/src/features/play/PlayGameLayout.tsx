import type { PrivatePlanningState } from "@api-types"
import { Outlet } from "@tanstack/react-router"
import { useState } from "react"
import type { ReactElement } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { Alert, AlertDescription, AlertTitle } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { PageHeader } from "@/features/PageHeader.tsx"
import { GameLayout, GameLayoutSkeleton } from "@/features/play/components/GameLayout.tsx"
import { PlayGameContextProvider, type PlayGameData } from "@/features/play/PlayContext.tsx"
import { useGameDetailsQuery } from "@/lib/api/useGameDetailsQuery.ts"
import { usePlayerViewQuery } from "@/lib/api/usePlayerViewQuery.ts"
import { usePrivatePlanningSubscription } from "@/lib/api/usePrivatePlanningSubscription.ts"
import { useTurnStateSubscription } from "@/lib/api/useTurnStateSubscription.ts"
import { useLogger } from "@/lib/LoggerContext.tsx"

export function PlayGameLayout({ gameId }: { gameId: GameId }): ReactElement {
  return <GameSession key={gameId} gameId={gameId} />
}

function GameSession({ gameId }: { gameId: GameId }): ReactElement {
  const logger = useLogger()
  const gameDetailsQuery = useGameDetailsQuery(gameId)
  const turnStateSubscription = useTurnStateSubscription(gameId)
  const playerViewQuery = usePlayerViewQuery(gameId, turnStateSubscription.data)

  if (gameDetailsQuery.isPending || playerViewQuery.isPending) {
    return <GameLayoutSkeleton />
  }

  if (gameDetailsQuery.isError) {
    logger.error("Could not fetch game", { gameId, error: gameDetailsQuery.error.message })
    return (
      <GameLoadError
        message={gameDetailsQuery.error.message}
        onRetry={() => {
          void gameDetailsQuery.refetch()
        }}
      />
    )
  }

  if (playerViewQuery.isError) {
    logger.error("Could not fetch game state", { gameId, error: playerViewQuery.error.message })
    return (
      <GameLoadError
        message={playerViewQuery.error.message}
        onRetry={() => {
          void playerViewQuery.refetch()
        }}
      />
    )
  }

  if (turnStateSubscription.status === "error") {
    logger.error("Could not fetch turn state", { gameId, error: turnStateSubscription.error.message })
    return (
      <GameLoadError
        message={turnStateSubscription.error.message}
        onRetry={() => {
          turnStateSubscription.reset()
        }}
      />
    )
  }

  if (turnStateSubscription.data === undefined) {
    return <GameLayoutSkeleton />
  }

  const data = { gameDetails: gameDetailsQuery.data, playerView: playerViewQuery.data, turnState: turnStateSubscription.data }
  const { playerView, turnState } = data
  if (playerView.gameId !== gameId) {
    return <GameLayoutSkeleton />
  }
  if (
    playerView.turn === null ||
    playerView.turn !== turnState.turn ||
    playerView.ending !== null ||
    turnState.turnStatus === TurnStatus.COMPLETED
  ) {
    return <GameContent {...data} privatePlanning={undefined} />
  }

  return <PlanningSession key={`${playerView.player.id}-${playerView.turn}`} {...data} turn={playerView.turn} />
}

function PlanningSession(data: Omit<PlayGameData, "privatePlanning"> & { turn: number }): ReactElement {
  const { gameId, player } = data.playerView
  const [snapshot, setSnapshot] = useState<PrivatePlanningState>()
  const subscription = usePrivatePlanningSubscription({ gameId, turn: data.turn }, (incoming) => {
    if (incoming.gameId === gameId && incoming.playerId === player.id && incoming.turn === data.turn) {
      setSnapshot(incoming)
    }
  })
  if (subscription.status === "error") {
    return <GameLoadError message={subscription.error.message} onRetry={subscription.reset} />
  }
  return snapshot === undefined ? <GameLayoutSkeleton /> : <GameContent {...data} privatePlanning={snapshot} />
}

function GameContent(data: PlayGameData): ReactElement {
  return (
    <PlayGameContextProvider {...data}>
      <GameLayout gameId={data.gameDetails.id}>
        <Outlet />
      </GameLayout>
    </PlayGameContextProvider>
  )
}

function GameLoadError({ message, onRetry }: { message: string; onRetry: () => void }): ReactElement {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <PageHeader title="Could not load game" />
      <Alert variant="destructive">
        <AlertTitle>Game data is unavailable</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <Button className="self-start" onClick={onRetry}>
        Retry
      </Button>
    </main>
  )
}
