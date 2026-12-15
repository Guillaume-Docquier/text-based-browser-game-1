import { usePlayGameContext } from "../PlayContext.tsx"
import { useOrderDraft } from "./OrderDraftContext.tsx"

export function useCreditBalance(): { total: number; committed: number; drafted: number } | undefined {
  const { playerView, committedOrders } = usePlayGameContext()
  const draft = useOrderDraft()
  if (committedOrders === undefined) {
    return undefined
  }
  const committed = committedOrders.reduce((total, order) => total + order.cost, 0)
  return { total: playerView.player.credits, committed, drafted: draft?.cost ?? 0 }
}
