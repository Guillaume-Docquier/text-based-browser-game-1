import type { PlayerView } from "@api-types"
import type { ReactElement } from "react"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { canClaimPlanet, type ClaimOrder } from "shared/domain/world/ships/ClaimOrder.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useClaimPlanet } from "@/lib/api/useClaimPlanet.ts"

export function ShipClaim({ shipId, planetId }: { shipId: ShipId; planetId: PlanetId }): ReactElement | null {
  const { playerView, canTakeAction } = usePlayGameContext()
  const mutation = useClaimPlanet(playerView.gameId)
  const ship = playerView.ships.find((s) => s.id === shipId)
  const planet = playerView.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === planetId)
  if (
    playerView.turn === null ||
    ship === undefined ||
    planet === undefined ||
    planet.observation !== "current" ||
    !canClaimPlanet(ship, planet, playerView.player.id)
  ) {
    return null
  }
  const ownOrder = playerView.claimOrders.find((c) => c.shipId === shipId)
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <ClaimPanel
      ship={ship}
      planet={planet}
      order={ownOrder}
      reserved={ship.order !== null || playerView.claimOrders.some((c) => c.planetId === planetId && c.shipId !== shipId)}
      open={canTakeAction}
      pending={mutation.isPending}
      error={mutation.error?.message}
      submit={() => {
        mutation.mutate({ ...target, action: "submit", shipId, planetId })
      }}
      cancel={(orderId) => {
        mutation.mutate({ ...target, action: "cancel", orderId })
      }}
    />
  )
}

export function ClaimPanel({
  ship,
  planet,
  order,
  reserved,
  open,
  pending,
  error,
  submit,
  cancel,
}: {
  ship: Pick<PlayerView["ships"][number], "id" | "type">
  planet: { name: string; coordinates: string }
  order: ClaimOrder | undefined
  reserved: boolean
  open: boolean
  pending: boolean
  error: string | undefined
  submit: () => void
  cancel: (id: string) => void
}): ReactElement {
  const title = order === undefined ? "Claim planet" : "Planned claim"
  return (
    <section aria-label={title} className="mt-3 space-y-2 rounded-lg border border-border p-3">
      <h3 className="font-heading font-semibold">{title}</h3>
      <p>
        {SHIP_NAMES[ship.type]} {ship.id} · {planet.name} · {planet.coordinates}
      </p>
      <p className="text-sm text-muted-foreground">
        A claim costs no credits. If it succeeds, it consumes this ship and establishes a command center.
      </p>
      {order === undefined ? (
        <Button size="sm" disabled={!open || pending || reserved} onClick={submit}>
          Claim planet
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={!open || pending}
          onClick={() => {
            cancel(order.id)
          }}
        >
          Cancel claim
        </Button>
      )}
      {reserved && <p className="text-sm">This ship or planet already has an order in your plan.</p>}
      {error !== undefined && <p role="alert">{error}</p>}
    </section>
  )
}
