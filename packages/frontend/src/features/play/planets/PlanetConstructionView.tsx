import type { Planet } from "@api-types"
import { type ReactElement, useEffect } from "react"
import { useConstructionActions } from "@/features/play/actions/useConstructionActions.ts"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { PlanetView } from "./PlanetView.tsx"

export function PlanetConstructionView({
  planet,
  ownerName,
  onBack,
}: {
  planet: Planet
  ownerName: string | undefined
  onBack: () => void
}): ReactElement {
  const { playerView, constructionOrders, constructionChoice, setConstructionChoice, constructionDraft, canEditConstruction } =
    usePlayGameContext()
  const actions = useConstructionActions()

  useEffect(
    (): (() => void) => () => {
      setConstructionChoice(undefined)
    },
    [setConstructionChoice],
  )

  return (
    <PlanetView
      planet={planet}
      buildings={playerView.buildings.filter(({ planetId }) => planetId === planet.id)}
      ownerName={ownerName}
      onBack={onBack}
      construction={{
        orders: constructionOrders.filter(({ planetId }) => planetId === planet.id),
        choice: constructionChoice,
        draft: constructionDraft,
        canEdit: canEditConstruction,
        isPending: actions.isPending,
        error: actions.error,
        onChoose: (choice) => {
          if (!actions.isPending) {
            actions.clearError()
          }
          setConstructionChoice(choice)
        },
        onSubmit: (details) => {
          actions.submit(details, () => {
            setConstructionChoice((current) => (current === details ? undefined : current))
          })
        },
        onCancel: actions.cancel,
      }}
    />
  )
}
