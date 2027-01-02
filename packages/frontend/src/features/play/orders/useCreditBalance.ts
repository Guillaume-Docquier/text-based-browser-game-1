import type { Credits } from "shared/domain/players/Credits.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { usePreviewedCreditChange } from "./OrderPreviewContext.tsx"

type CreditBalance = {
  total: Credits
  committed: number
  preview: number
  canAfford: (credits: Credits) => boolean
}

export function useCreditBalance(): CreditBalance | undefined {
  const { worldView, committedOrders } = usePlayGameContext()
  const preview = usePreviewedCreditChange()
  if (committedOrders === undefined) {
    return undefined
  }
  const total = worldView.player.credits
  const committed = committedOrders.reduce((sum, order) => sum + order.cost, 0)
  return { total, committed, preview, canAfford: (credits) => credits <= total - committed }
}
