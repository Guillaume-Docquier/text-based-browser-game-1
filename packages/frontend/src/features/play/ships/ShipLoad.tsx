import { useState, type ReactElement } from "react"
import { itemName, makerOf, type Item, type ItemId, type Pile } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { accessiblePile, type LoadOrder } from "shared/domain/world/ships/LoadOrder.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useLoadItems } from "@/lib/api/useLoadItems.ts"

export function ShipLoad({ shipId, planetId }: { shipId: ShipId; planetId: PlanetId }): ReactElement | null {
  const { playerView, gameDetails, canTakeAction } = usePlayGameContext(),
    mutation = useLoadItems(playerView.gameId)
  const ship = playerView.ships.find((s) => s.id === shipId && s.ownerPlayerId === playerView.player.id && s.planetId === planetId)
  const colony = playerView.stockpiles.colonies.find((c) => c.planetId === planetId)
  if (playerView.turn === null || ship === undefined || colony === undefined || ship.cargoSize === 0) {
    return null
  }
  const owner = playerView.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === planetId)?.ownerPlayerId === playerView.player.id
  const committed = new Set([
    ...playerView.loadOrders.flatMap((o) => o.items.map((i) => i.id)),
    ...playerView.refineOrders.flatMap((o) => o.itemIds),
    ...playerView.releaseOrders.flatMap((o) => o.itemIds),
  ])
  const options = [
    ...colony.dropOff.map((item) => ({ item, pile: "DROP_OFF" as const })),
    ...colony.pickup.map((item) => ({ item, pile: "PICKUP" as const })),
  ]
    .filter(
      ({ item, pile }) =>
        accessiblePile(pile, owner) &&
        (!committed.has(item.id) || playerView.loadOrders.some((o) => o.shipId === shipId && o.items.some((i) => i.id === item.id))),
    )
    .map(({ item, pile }) => ({
      item,
      pile,
      producer: gameDetails.players.find((p) => p.id === makerOf(item))?.alias ?? makerOf(item),
    }))
  const order = playerView.loadOrders.find((o) => o.shipId === shipId),
    target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <LoadPanel
      key={`${shipId}-${playerView.turn}-${order?.id ?? "draft"}`}
      name={`${SHIP_NAMES[ship.type]} ${ship.id}`}
      capacity={ship.cargoSize}
      used={ship.cargo.length}
      options={options}
      order={order}
      open={
        canTakeAction &&
        ship.order === null &&
        !playerView.unloadOrders.some((o) => o.shipId === shipId) &&
        !playerView.claimOrders.some((o) => o.shipId === shipId)
      }
      pending={mutation.isPending}
      error={mutation.error?.message}
      submit={(itemIds) => {
        mutation.mutate({ ...target, action: "submit", shipId, planetId, itemIds })
      }}
      cancel={(orderId) => {
        mutation.mutate({ ...target, action: "cancel", orderId })
      }}
    />
  )
}
type LoadProps = {
  name: string
  used: number
  capacity: number
  options: ReadonlyArray<{ item: Item; pile: Pile; producer: string }>
  order?: LoadOrder
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[]) => void
  cancel: (id: string) => void
}
function pileName(pile: Pile): string {
  return pile === "PICKUP" ? "Public pickup" : "Private drop-off"
}
export function LoadPanel({ name, capacity, used, options, order, open, pending, error, submit, cancel }: LoadProps): ReactElement {
  const [draft, setDraft] = useState<ItemId[]>([])
  const selected = options.filter((o) => draft.includes(o.item.id)).map((o) => o.item.id)
  if (selected.length !== draft.length) {
    setDraft(selected)
  }
  const planned = order?.items.length ?? selected.length
  return (
    <section
      aria-label={order === undefined ? "Load cargo" : "Planned load"}
      className="mt-3 space-y-2 rounded-lg border border-border p-3 text-sm"
    >
      <h3 className="font-heading font-semibold">
        {order === undefined ? "Load cargo" : "Planned load"} · {name}
      </h3>
      <p>
        {used} occupied · {capacity - used} free · {capacity} total slots
      </p>
      {planned > 0 && (
        <p>
          After loading · {used + planned} of {capacity} slots occupied
        </p>
      )}
      {order === undefined ? (
        <fieldset disabled={!open || pending} className="space-y-2">
          {options.map(({ item, pile, producer }) => (
            <label key={item.id} className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                aria-label={`Load ${itemName(item.type)} ${item.id}`}
                checked={selected.includes(item.id)}
                disabled={!selected.includes(item.id) && selected.length >= capacity - used}
                onChange={(e) => {
                  setDraft(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))
                }}
              />
              <span className="min-w-0">
                <span className="block break-all">
                  {itemName(item.type)} {item.id}
                </span>
                <span className="text-muted-foreground">
                  {pileName(pile)} · {producer} · Turn {item.producedTurn}
                </span>
              </span>
            </label>
          ))}
          {options.length === 0 && <p>No eligible items.</p>}
          <Button
            size="sm"
            disabled={selected.length === 0 || selected.length > capacity - used}
            onClick={() => {
              submit(selected)
            }}
          >
            Submit load
          </Button>
        </fieldset>
      ) : (
        <>
          <ul>
            {order.items.map((item) => (
              <li className="break-all" key={item.id}>
                {itemName(options.find((o) => o.item.id === item.id)?.item.type ?? "METAL")} {item.id} · {pileName(item.pile)}
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            disabled={!open || pending}
            onClick={() => {
              cancel(order.id)
            }}
          >
            Cancel load
          </Button>
        </>
      )}
      {error !== undefined && <p role="alert">{error}</p>}
    </section>
  )
}
