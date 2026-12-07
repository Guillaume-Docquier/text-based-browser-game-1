import type { GameDetails, PlayerView, PrivatePlanningState, TurnState } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import { createContext, type PropsWithChildren, type ReactElement, useContext, useEffect, useState } from "react"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { planPlayerView, type PlayerPlanning } from "./planPlayerView.ts"

export type PlayGameData = {
  gameDetails: GameDetails
  turnState: TurnState
  playerView: PlayerView
  privatePlanning: PrivatePlanningState | undefined
}

type PlayGameContextValue = PlayGameData & {
  planning: PlayerPlanning
  canTakeAction: boolean
  isCurrentPlayerReady: boolean
}

const PlayContext = createContext<PlayGameContextValue | undefined>(undefined)

export const usePlayGameContext = (): PlayGameContextValue => {
  const context = useContext(PlayContext)

  if (context === undefined) {
    throw new Error("usePlayGameContext must be used under the play game route")
  }

  return context
}

export function PlayGameContextProvider({
  gameDetails,
  turnState,
  playerView,
  privatePlanning,
  children,
}: PropsWithChildren<PlayGameData>): ReactElement {
  const planning = planPlayerView(playerView, privatePlanning?.orders ?? [])
  const beforeDeadline = useBeforeDeadline(turnState.turnEndsAt)
  const canTakeAction =
    privatePlanning !== undefined &&
    playerView.ending === null &&
    gameDetails.status === GameStatus.IN_PROGRESS &&
    turnState.turnStatus === TurnStatus.COLLECTING_ACTIONS &&
    playerView.turn === turnState.turn &&
    beforeDeadline
  const isCurrentPlayerReady = turnState.readinessByPlayerId[playerView.player.id]
  Assert.isDefined(isCurrentPlayerReady)

  const value = {
    gameDetails,
    turnState,
    playerView,
    privatePlanning,
    planning,
    canTakeAction,
    isCurrentPlayerReady,
  }
  return <PlayContext.Provider value={value}>{children}</PlayContext.Provider>
}

function useBeforeDeadline(deadline: string | null): boolean {
  const readDeadline = (): { deadline: string | null; isOpen: boolean } => ({
    deadline,
    isOpen: deadline !== null && Date.now() < Date.parse(deadline),
  })
  const [state, setState] = useState(readDeadline)
  if (state.deadline !== deadline) {
    setState(readDeadline)
  }
  useEffect(() => {
    if (!state.isOpen || deadline === null) {
      return
    }
    const remainingMs = Date.parse(deadline) - Date.now()
    const timer = setTimeout(() => {
      setState({ deadline, isOpen: false })
    }, remainingMs)
    return (): void => {
      clearTimeout(timer)
    }
  }, [deadline, state.isOpen])
  return state.isOpen
}
