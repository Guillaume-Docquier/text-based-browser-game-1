import type { GameDetails, PlayerView, PrivatePlanningState, TurnState } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import {
  createContext,
  type Dispatch,
  type PropsWithChildren,
  type ReactElement,
  type SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useState,
} from "react"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import type { Order } from "shared/domain/orders/Order.ts"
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
type EditorDraft = { editor: string; order: Order; turn: number | null }
const DraftContext = createContext<Dispatch<SetStateAction<EditorDraft | undefined>> | undefined>(undefined)

export function useOrderDraft(): (order: Order | undefined) => void {
  const editor = useId()
  const { turn } = usePlayGameContext().playerView
  const setDraft = useContext(DraftContext)
  Assert.isDefined(setDraft)
  const publish = useCallback(
    (order: Order | undefined): void => {
      setDraft((active) => (order === undefined ? (active?.editor === editor ? undefined : active) : { editor, turn, order }))
    },
    [editor, setDraft, turn],
  )
  useLayoutEffect(() => {
    return (): void => {
      publish(undefined)
    }
  }, [publish])
  return publish
}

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
  const [active, setDraft] = useState<EditorDraft>()
  const beforeDeadline = useBeforeDeadline(turnState.turnEndsAt)
  const canTakeAction =
    privatePlanning !== undefined &&
    playerView.ending === null &&
    gameDetails.status === GameStatus.IN_PROGRESS &&
    turnState.turnStatus === TurnStatus.COLLECTING_ACTIONS &&
    playerView.turn === turnState.turn &&
    beforeDeadline
  const accepted = planPlayerView(playerView, privatePlanning?.orders ?? [])
  const draft = canTakeAction && active?.turn === playerView.turn ? accepted.turnPlan?.previewDraft(active.order) : undefined
  if (active !== undefined && draft === undefined) {
    setDraft(undefined)
  }
  const isCurrentPlayerReady = turnState.readinessByPlayerId[playerView.player.id]
  Assert.isDefined(isCurrentPlayerReady)

  const value = {
    gameDetails,
    turnState,
    playerView,
    privatePlanning,
    planning: { ...accepted, draft },
    canTakeAction,
    isCurrentPlayerReady,
  }
  return (
    <PlayContext.Provider value={value}>
      <DraftContext.Provider value={setDraft}>{children}</DraftContext.Provider>
    </PlayContext.Provider>
  )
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
