import type { OrdersForTurn, PlayerView } from "@api-types"
import { Result } from "@guillaume-docquier/tools-ts"
import { useState } from "react"
import type { BuildStructureOrderDetails } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { ConstructionRules } from "shared/game-rules/buildings/ConstructionRules.ts"

export type ConstructionDraft = {
  draftOrder: BuildStructureOrderDetails | undefined
  setDraftOrder: (order: BuildStructureOrderDetails | undefined) => void
  draftedCost: number
  committedCost: number
}

export function useConstructionDraft(playerView: PlayerView, orders: OrdersForTurn | undefined, canEdit: boolean): ConstructionDraft {
  const [draftOrder, setDraftOrder] = useState<BuildStructureOrderDetails>()
  const [draftTurn, setDraftTurn] = useState(playerView.turn)
  if (draftTurn !== playerView.turn) {
    setDraftTurn(playerView.turn)
    setDraftOrder(undefined)
  }
  const currentOrders = orders?.turn === playerView.turn ? orders.orders : []
  return {
    draftOrder,
    setDraftOrder,
    draftedCost: canEdit ? draftCost(playerView, currentOrders, draftOrder) : 0,
    committedCost: ConstructionRules.committedCost(currentOrders),
  }
}

function draftCost(playerView: PlayerView, orders: OrdersForTurn["orders"], draft: BuildStructureOrderDetails | undefined): number {
  if (draft === undefined) {
    return 0
  }
  const validation = ConstructionRules.validate(draft, {
    playerId: playerView.player.id,
    credits: playerView.player.credits,
    planets: playerView.galaxy.systems.flatMap((system) => system.planets),
    buildings: playerView.buildings,
    orders,
  })
  return Result.isSuccess(validation) ? validation.value : 0
}
