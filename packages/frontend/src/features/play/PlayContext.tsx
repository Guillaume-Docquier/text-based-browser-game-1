import type { GameDetails, OrdersForTurn, PlayerView, TurnState } from "@api-types"
import { Assert, Result } from "@guillaume-docquier/tools-ts"
import {
  createContext,
  type Dispatch,
  type PropsWithChildren,
  type ReactElement,
  type SetStateAction,
  useContext,
  useEffect,
  useState,
} from "react"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import type { BuildStructureOrderDetails, ConstructionOrder } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { committedConstructionCost, validateBuildOrder } from "shared/game-rules/buildings/buildOrderRules.ts"

export type PlayGameData = {
  gameDetails: GameDetails
  turnState: TurnState
  playerView: PlayerView
  ordersForTurn?: OrdersForTurn | undefined
}

type PlayGameContextValue = PlayGameData & {
  canTakeAction: boolean
  isCurrentPlayerReady: boolean
  constructionOrders: readonly ConstructionOrder[]
  committedCredits: number
  canEditConstruction: boolean
  hasCurrentOrders: boolean
  constructionChoice: BuildStructureOrderDetails | undefined
  constructionDraft: BuildStructureOrderDetails | undefined
  setConstructionChoice: Dispatch<SetStateAction<BuildStructureOrderDetails | undefined>>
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
  ordersForTurn,
  children,
}: PropsWithChildren<PlayGameData>): ReactElement {
  const [constructionChoice, setConstructionChoice] = useState<BuildStructureOrderDetails>()
  const beforeDeadline = useBeforeDeadline(turnState.turnEndsAt)
  const canTakeAction = beforeDeadline && isCollectingActions(gameDetails, turnState, playerView)
  const isCurrentPlayerReady = turnState.readinessByPlayerId[playerView.player.id]
  Assert.isDefined(isCurrentPlayerReady)

  const hasCurrentOrders = ordersForTurn?.turn === playerView.turn
  const constructionOrders = hasCurrentOrders
    ? ordersForTurn.orders.filter((order): order is ConstructionOrder => order.type === OrderType.BUILD_STRUCTURE)
    : []
  const canEditConstruction = canTakeAction && !isCurrentPlayerReady && hasCurrentOrders
  const constructionDraft =
    canEditConstruction && constructionChoice !== undefined
      ? getConstructionDraft(constructionChoice, constructionOrders, playerView)
      : undefined

  const value = {
    gameDetails,
    turnState,
    playerView,
    canTakeAction,
    isCurrentPlayerReady,
    constructionOrders,
    committedCredits: committedConstructionCost(constructionOrders),
    canEditConstruction,
    hasCurrentOrders,
    constructionChoice,
    constructionDraft,
    setConstructionChoice,
  }
  return <PlayContext.Provider value={value}>{children}</PlayContext.Provider>
}

function isCollectingActions(gameDetails: GameDetails, turnState: TurnState, playerView: PlayerView): boolean {
  return (
    gameDetails.status === GameStatus.IN_PROGRESS &&
    turnState.turnStatus === TurnStatus.COLLECTING_ACTIONS &&
    playerView.turn === turnState.turn
  )
}

function getConstructionDraft(
  order: BuildStructureOrderDetails,
  orders: readonly ConstructionOrder[],
  view: PlayerView,
): BuildStructureOrderDetails | undefined {
  const result = validateBuildOrder(order, {
    playerId: view.player.id,
    credits: view.player.credits,
    planet: view.galaxy.systems.flatMap(({ planets }) => planets).find(({ id }) => id === order.planetId),
    buildings: view.buildings.filter(({ planetId }) => planetId === order.planetId),
    orders,
  })
  return Result.isSuccess(result) ? result.value : undefined
}

function useBeforeDeadline(deadline: string): boolean {
  const readDeadline = (): { deadline: string; isOpen: boolean } => ({ deadline, isOpen: Date.now() < Date.parse(deadline) })
  const [state, setState] = useState(readDeadline)
  if (state.deadline !== deadline) {
    setState(readDeadline)
  }
  useEffect(() => {
    if (!state.isOpen) {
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
