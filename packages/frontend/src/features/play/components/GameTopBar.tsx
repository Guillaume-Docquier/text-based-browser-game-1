import { RefreshCw } from "lucide-react"
import { type ReactElement, useEffect, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import type { useUpdateReadinessAction } from "@/features/play/actions/useUpdateReadinessAction.ts"
import { CreditBalance } from "@/features/play/components/CreditBalance.tsx"
import { TurnButton, TurnTimer } from "@/features/play/components/TurnButton.tsx"
import { useCreditBalance } from "@/features/play/orders/useCreditBalance.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useRefreshClientData } from "@/lib/api/useRefreshClientData.ts"
import { useLogger } from "@/lib/LoggerContext.tsx"

type GameTopBarProps = { updateReadiness: ReturnType<typeof useUpdateReadinessAction> }

export function GameTopBar({ updateReadiness }: GameTopBarProps): ReactElement {
  const balance = useCreditBalance()
  const { gameDetails, turnState, canTakeAction, isCurrentPlayerReady } = usePlayGameContext()

  const [currentTime, setCurrentTime] = useState(() => new Date())
  const turnEndsAt = new Date(turnState.turnEndsAt)
  const timeLeft = calculateTimeLeft({ past: currentTime, future: turnEndsAt })
  const turnEndsAtLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(turnEndsAt)

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return (): void => {
      clearInterval(interval)
    }
  }, [])

  const players = gameDetails.players
  const ready = players.filter(({ id }) => turnState.readinessByPlayerId[id]).length
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex h-(--hud) cursor-default justify-between text-card-foreground select-none max-[1100px]:pb-15">
      <div className="relative isolate flex w-(--panel) items-center pr-[min(7%,65px)] pl-7 max-sm:pl-2">
        <PanelBackground />
        <TurnTimer
          turn={turnState.turn}
          status={turnState.turnStatus}
          countdown={timeLeft.duration}
          deadline={turnEndsAtLabel}
          isLockedIn={isCurrentPlayerReady}
        />
      </div>
      <div className="relative isolate flex w-(--panel) items-center justify-end gap-3 pr-7 pl-20 max-[1250px]:pr-2 max-[820px]:flex-col max-[820px]:justify-center max-[820px]:gap-1 max-[820px]:pl-6 min-[1250px]:gap-6">
        <PanelBackground mirrored />
        <div className="@container w-[226px] min-w-0 max-w-full">
          {balance === undefined ? (
            <span className="text-sm text-muted-foreground">Updating credits...</span>
          ) : (
            <CreditBalance {...balance} />
          )}
        </div>
        <div className="h-10 w-px shrink-0 bg-muted-foreground/65 max-[820px]:hidden" />
        <TurnButton
          status={turnState.turnStatus}
          ready={ready}
          participants={players.length}
          refresh={timeLeft.noTimeLeft ? <NextTurnRefreshButton detail={turnEndsAtLabel} /> : null}
          isLockedIn={isCurrentPlayerReady}
          isPending={updateReadiness.isPending}
          disabled={!canTakeAction}
          onToggle={() => {
            updateReadiness.submit({ isReady: !isCurrentPlayerReady })
          }}
        />
        {updateReadiness.error === null ? null : (
          <Alert variant="destructive" className="absolute top-full right-2 z-20 mt-2 w-72 bg-card">
            <AlertTitle className="font-normal">Could not change lock-in status</AlertTitle>
            <AlertDescription>{updateReadiness.error.message}</AlertDescription>
          </Alert>
        )}
      </div>
    </header>
  )
}

function PanelBackground({ mirrored = false }: { mirrored?: boolean }): ReactElement {
  return (
    <div aria-hidden className={`absolute inset-0 -z-10 flex ${mirrored ? "-scale-x-100" : ""}`}>
      <div className="flex grow items-end bg-card">
        <div className="h-px w-full bg-linear-to-r from-border to-muted-foreground/85" />
      </div>
      <div className="-ml-px flex w-[76px] flex-col max-[820px]:w-8">
        <div className="grow bg-card" />
        <svg viewBox="0 0 76 76" className="aspect-square w-full fill-card">
          <path d="M0 0 H76 L0 76 Z" />
          <path d="M0 75 L75 0" className="stroke-muted-foreground/85" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  )
}

function NextTurnRefreshButton({ detail }: { detail: string }): ReactElement {
  const logger = useLogger()
  const refreshClientData = useRefreshClientData()
  const [isRefreshing, setIsRefreshing] = useState(false)

  async function refreshGameData(): Promise<void> {
    setIsRefreshing(true)

    try {
      await refreshClientData()
    } catch (error: unknown) {
      logger.error("Could not refresh game data", { error: error instanceof Error ? error.message : String(error) })
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      aria-label="Refresh game data for the next turn"
      className="h-9 w-full text-sm font-normal"
      title={detail}
      disabled={isRefreshing}
      onClick={() => {
        void refreshGameData()
      }}
    >
      <RefreshCw className={`size-4 text-primary ${isRefreshing ? "animate-spin" : ""}`} />
      {isRefreshing ? "Refreshing..." : "Refresh"}
    </Button>
  )
}

type TimeLeft = {
  noTimeLeft: boolean
  duration: Temporal.Duration
}

function calculateTimeLeft(config: { past: Date; future: Date }): TimeLeft {
  const past = Temporal.Instant.fromEpochMilliseconds(config.past.getTime())
  const future = Temporal.Instant.fromEpochMilliseconds(config.future.getTime())
  const duration = past.until(future).round({ largestUnit: "days" })

  return {
    noTimeLeft: duration.total("seconds") <= 0,
    duration: duration.sign < 0 ? Temporal.Duration.from({ seconds: 0 }) : duration,
  }
}
