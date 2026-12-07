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
import type { BuildingDefinitions } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { planPlayerView, type PlayerPlanning } from "./planPlayerView.ts"

export type PlayGameData = {
  gameDetails: GameDetails
  turnState: TurnState
  playerView: PlayerView
  privatePlanning: PrivatePlanningState | undefined
}

type PlayGameContextValue = PlayGameData & {
  activeDraft: EditorDraft | undefined
  planning: PlayerPlanning
  canTakeAction: boolean
  isCurrentPlayerReady: boolean
}

const PlayContext = createContext<PlayGameContextValue | undefined>(undefined)
type EditorDraft = { editor: string; order: Order; turn: number | null }
const DraftContext = createContext<Dispatch<SetStateAction<EditorDraft | undefined>> | undefined>(undefined)

export function useOrderDraft(): (order: Order | undefined) => void {
  return useEditorDraft().publish
}

export function useEditorDraft(): { order: Order | undefined; publish: (order: Order | undefined) => void } {
  const editor = useId()
  const {
    playerView: { turn },
    activeDraft,
  } = usePlayGameContext()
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
  return { order: activeDraft?.editor === editor ? activeDraft.order : undefined, publish }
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
  buildingDefinitions,
}: PropsWithChildren<PlayGameData & { buildingDefinitions?: BuildingDefinitions }>): ReactElement {
  const [active, setDraft] = useState<EditorDraft>()
  const beforeDeadline = useBeforeDeadline(turnState.turnEndsAt)
  const canTakeAction =
    privatePlanning !== undefined &&
    playerView.ending === null &&
    gameDetails.status === GameStatus.IN_PROGRESS &&
    turnState.turnStatus === TurnStatus.COLLECTING_ACTIONS &&
    playerView.turn === turnState.turn &&
    beforeDeadline
  const accepted = planPlayerView(playerView, privatePlanning?.orders ?? [], buildingDefinitions)
  const order = canTakeAction && active?.turn === playerView.turn ? retainEligibleInputs(accepted, active.order) : undefined
  const draft = order === undefined ? undefined : accepted.turnPlan?.previewDraft(order)
  const draftRefiningInputs =
    draft === undefined && order?.type === "refining" ? { buildingId: order.buildingId, itemIds: order.itemIds } : undefined
  if (active !== undefined) {
    if (draft === undefined && draftRefiningInputs === undefined) {
      setDraft(undefined)
    } else if (order !== undefined && order !== active.order) {
      setDraft({ ...active, order })
    }
  }
  const isCurrentPlayerReady = turnState.readinessByPlayerId[playerView.player.id]
  Assert.isDefined(isCurrentPlayerReady)

  const value = {
    gameDetails,
    turnState,
    playerView,
    privatePlanning,
    planning: { ...accepted, draft, draftRefiningInputs },
    activeDraft: active,
    canTakeAction,
    isCurrentPlayerReady,
  }
  return (
    <PlayContext.Provider value={value}>
      <DraftContext.Provider value={setDraft}>{children}</DraftContext.Provider>
    </PlayContext.Provider>
  )
}

function retainEligibleInputs(plan: Pick<PlayerPlanning, "inventoryChoices">, order: Order): Order | undefined {
  if (!("itemIds" in order)) {
    return order
  }
  const choices = plan.inventoryChoices(order)
  if (choices.selectedItemIds.length === 0 || ("output" in order && !choices.outputs.includes(order.output))) {
    return undefined
  }
  return order.itemIds.length === choices.selectedItemIds.length ? order : { ...order, itemIds: choices.selectedItemIds }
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
