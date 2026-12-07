import type { ReactElement } from "react"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import { Button } from "@/components/button.tsx"
import { useOrderDraft, usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useOrderAction } from "../actions/useOrderAction.ts"
import { BUILDING_APPEARANCE } from "../planets/buildingPresentation.ts"

export function ShipClaim({
  shipId,
  planetId,
  onPreview,
}: {
  shipId: ShipId
  planetId: PlanetId
  onPreview?: () => void
}): ReactElement | null {
  const { playerView, gameDetails, canTakeAction, planning } = usePlayGameContext()
  const mutation = useOrderAction()
  const publish = useOrderDraft()
  const accepted = planning.turnPlan?.accepted.find(({ order }) => order.payload.type === "colonization" && order.payload.shipId === shipId)
  const draft = planning.draft?.order.type === "colonization" && planning.draft.order.shipId === shipId ? planning.draft : undefined
  const proposal = accepted ?? draft
  if (proposal === undefined) {
    if (planning.turnPlan?.colonizationChoices(planetId).includes(shipId) !== true) {
      return null
    }
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={!canTakeAction}
        onClick={() => {
          onPreview?.()
          publish({ type: "colonization", shipId })
        }}
      >
        Preview claim
      </Button>
    )
  }

  const consume = proposal.effects.find((effect) => effect.type === "consumeShip")
  const settlement = proposal.effects.find((effect) => effect.type === "settlePlanet" && effect.claim?.planetId === planetId)
  const placement = proposal.effects.find((effect) => effect.type === "placeBuilding" && effect.claim?.planetId === planetId)
  const ship = playerView.ships.find((candidate) => consume?.type === "consumeShip" && candidate.id === consume.shipId)
  const planet = playerView.galaxy.systems.flatMap((system) => system.planets).find((candidate) => candidate.id === planetId)
  if (ship === undefined || planet === undefined || settlement?.type !== "settlePlanet" || placement?.type !== "placeBuilding") {
    return null
  }
  const owner = gameDetails.players.find(({ id }) => id === settlement.playerId)
  return (
    <ClaimPanel
      ship={SHIP_NAMES[ship.type] + " " + ship.id}
      planet={planet.name + " · " + planet.coordinates}
      building={BUILDING_APPEARANCE[placement.buildingType].name}
      site={placement.site}
      owner={owner?.alias ?? settlement.playerId}
      cost={proposal.reservations.cost}
      status={accepted === undefined ? "Draft" : "Planned"}
      disabled={!canTakeAction || mutation.isPending}
      error={mutation.error?.message}
      confirm={() => {
        mutation.submit({ type: "colonization", shipId })
      }}
      dismiss={() => {
        if (accepted === undefined) {
          publish(undefined)
        } else {
          mutation.cancel(accepted.order.id)
        }
      }}
    />
  )
}

export function ClaimPanel({
  ship,
  planet,
  building,
  site,
  owner,
  cost,
  status,
  disabled,
  error,
  confirm,
  dismiss,
}: {
  ship: string
  planet: string
  building: string
  site: number
  owner: string
  cost: number
  status: "Draft" | "Planned"
  disabled: boolean
  error?: string | undefined
  confirm: () => void
  dismiss: () => void
}): ReactElement {
  const title = status + " claim"
  return (
    <section aria-label={title} className="mt-3 space-y-2 rounded-lg border border-border p-3">
      <h3 className="font-heading font-semibold">{title}</h3>
      <p>
        {planet} · {cost} credits
      </p>
      <p className="text-sm">
        If the claim succeeds, {ship} is consumed and {owner} takes ownership. {building} occupies Hex {site + 1}. Construction opens next
        turn.
      </p>
      <div className="flex flex-wrap gap-2">
        {status === "Draft" && (
          <Button size="sm" disabled={disabled} onClick={confirm}>
            Claim planet
          </Button>
        )}
        <Button variant="outline" size="sm" disabled={disabled} onClick={dismiss}>
          {status === "Draft" ? "Discard claim" : "Cancel claim"}
        </Button>
      </div>
      {error !== undefined && <p role="alert">{error}</p>}
    </section>
  )
}
