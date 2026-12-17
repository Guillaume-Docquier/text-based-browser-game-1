import type { Credits } from "shared/domain/players/Credits.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { useOrderDraft } from "./OrderDraftContext.tsx"

type CreditBalance = {
  total: Credits
  committed: number
  drafted: number
  canAfford: (credits: Credits) => boolean
  shortfall: (credits: Credits) => number
}

export function useCreditBalance(): CreditBalance | undefined {
  const { playerView, committedOrders } = usePlayGameContext()
  const draft = useOrderDraft()
  if (committedOrders === undefined) {
    return undefined
  }
  const total = playerView.player.credits
  const committed = committedOrders.reduce((sum, order) => sum + order.cost, 0)
  const available = total - committed
  return {
    total,
    committed,
    drafted: draft?.cost ?? 0,
    canAfford: (credits) => credits <= available,
    shortfall: (credits) => Math.max(0, credits - available),
  }
}
