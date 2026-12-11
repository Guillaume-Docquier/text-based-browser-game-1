import type { ComponentProps, ReactElement } from "react"
import { useEffect } from "react"
import { useConstructionActions } from "@/features/play/actions/useConstructionActions.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { PlanetView } from "./PlanetView.tsx"

export function ConstructionPlanetView(props: ComponentProps<typeof PlanetView>): ReactElement {
  const { playerView, orders, draftOrder, setDraftOrder, canTakeAction, isCurrentPlayerReady } = usePlayGameContext()
  const actions = useConstructionActions()
  useEffect(
    () => (): void => {
      setDraftOrder(undefined)
    },
    [setDraftOrder],
  )
  const currentOrders = orders?.turn === playerView.turn ? orders.orders : []
  return (
    <PlanetView
      {...props}
      construction={{
        playerId: playerView.player.id,
        credits: playerView.player.credits,
        orders: currentOrders,
        draft: draftOrder,
        canEdit: canTakeAction && !isCurrentPlayerReady && orders?.turn === playerView.turn,
        pending: actions.isPending,
        error: actions.error?.message,
        onDraft: setDraftOrder,
        onSubmit: (order) => {
          actions.submit(order, () => {
            setDraftOrder(undefined)
          })
        },
        onCancel: actions.cancel,
      }}
    />
  )
}
