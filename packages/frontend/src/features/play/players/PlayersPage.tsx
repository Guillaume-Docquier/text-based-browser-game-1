import type { Player } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import { Check, CircleDashed } from "lucide-react"
import type { ReactElement } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/alert.tsx"
import { Button } from "@/components/button.tsx"
import { Card, CardContent } from "@/components/card.tsx"
import { useUpdateReadinessAction } from "@/features/play/actions/useUpdateReadinessAction.ts"
import { PlayerScores } from "@/features/play/galaxy/PlayerScores.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { formatPlayerColor, PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"

export function PlayersPage(): ReactElement {
  const { gameDetails, playerView, turnState, canTakeAction } = usePlayGameContext()
  const updateReadiness = useUpdateReadinessAction()

  return (
    <section className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
      <Header />
      {playerView.ending?.outcome === "LOSS" && (
        <p className="mb-4">All players share the loss. The swarm was unfinished after turn {playerView.ending.turn}.</p>
      )}
      {playerView.standings !== null ? (
        <PlayerScores
          players={gameDetails.players}
          scores={playerView.scores}
          standings={playerView.standings}
          currentPlayerId={playerView.player.id}
        />
      ) : (
        <PlayersTable>
          {gameDetails.players.map((player) => {
            const isReady = turnState.readinessByPlayerId[player.id]
            Assert.isDefined(isReady)
            return (
              <PlayerRow
                key={player.id}
                player={player}
                isCurrentPlayer={player.id === playerView.player.id}
                showReadiness={playerView.ending === null}
                isReady={isReady}
                disabled={!canTakeAction || updateReadiness.isPending}
                onToggle={() => {
                  updateReadiness.submit({ isReady: !isReady })
                }}
              />
            )
          })}
        </PlayersTable>
      )}
      <UpdateReadinessAlert error={updateReadiness.error} />
    </section>
  )
}

function Header(): ReactElement {
  return (
    <div className="mb-5">
      <h2 className="font-heading text-2xl font-semibold text-foreground">Players</h2>
    </div>
  )
}

function PlayersTable({ children }: { children: ReactElement[] }): ReactElement {
  return (
    <Card>
      <CardContent className="grid gap-2">{children}</CardContent>
    </Card>
  )
}

function PlayerRow({
  player,
  isCurrentPlayer,
  isReady,
  disabled,
  showReadiness,
  onToggle,
}: {
  showReadiness: boolean
  player: Player
  isCurrentPlayer: boolean
  isReady: boolean
  disabled: boolean
  onToggle: () => void
}): ReactElement {
  const colorLabel = formatPlayerColor(player.color)
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-border/60 bg-muted/20 px-4 py-3">
      {showReadiness && <PlayerReadiness isCurrentPlayer={isCurrentPlayer} isReady={isReady} disabled={disabled} onToggle={onToggle} />}
      <span
        aria-label={`${colorLabel} player color`}
        className="size-4 shrink-0 rounded-full border border-foreground/20"
        style={{ backgroundColor: PLAYER_COLOR_HEX[player.color] }}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="truncate font-medium text-foreground">{player.alias}</div>
        </div>
        <div className="text-xs text-muted-foreground">{colorLabel}</div>
      </div>
    </div>
  )
}

function PlayerReadiness({
  isCurrentPlayer,
  isReady,
  disabled,
  onToggle,
}: {
  isCurrentPlayer: boolean
  isReady: boolean
  disabled: boolean
  onToggle: () => void
}): ReactElement {
  if (isCurrentPlayer) {
    return (
      <Button variant="ghost" size="icon" aria-label="Ready" aria-pressed={isReady} disabled={disabled} onClick={onToggle}>
        <ReadinessIcon isReady={isReady} />
      </Button>
    )
  }

  return (
    <span role="img" aria-label={isReady ? "Ready" : "Not ready"} className="flex size-9 items-center justify-center">
      <ReadinessIcon isReady={isReady} />
    </span>
  )
}

function ReadinessIcon({ isReady }: { isReady: boolean }): ReactElement {
  return isReady ? (
    <Check aria-hidden="true" className="size-5 text-green-500" />
  ) : (
    <CircleDashed aria-hidden="true" className="size-5 text-muted-foreground" />
  )
}

function UpdateReadinessAlert({ error }: { error: { message: string } | null }): ReactElement | null {
  if (error === null) {
    return null
  }

  return (
    <Alert variant="destructive" className="mt-4">
      <AlertTitle>Could not change readiness</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  )
}
