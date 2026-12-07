import type { LoadOrder, PlayerView } from "@api-types"
import type { ReactElement } from "react"
import { itemName, makerOf, type ItemId } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { LocatedItem } from "shared/domain/world/warehouse.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useLoadItems } from "@/lib/api/useLoadItems.ts"
import { inventoryChoices } from "../inventoryChoices.ts"
import { useItemSelection } from "../useItemSelection.ts"

export function ShipLoad({ shipId, planetId }: { shipId: ShipId; planetId: PlanetId }): ReactElement | null {
  const { playerView, gameDetails, canTakeAction } = usePlayGameContext(),
    mutation = useLoadItems(playerView.gameId)
  const ship = stationedLoader(playerView, shipId, planetId)
  const colony = playerView.warehouses.colonies.find((c) => c.planetId === planetId)
  if (ship === undefined || colony === undefined) {
    return null
  }
  if (playerView.turn === null || ship.cargoSize === 0) {
    return null
  }
  const competing = [...playerView.unloadOrders, ...playerView.claimOrders]
  const order = playerView.loadOrders.find((o) => o.shipId === shipId),
    target = { gameId: playerView.gameId, turn: playerView.turn }
  const choices = order?.itemIds ?? inventoryChoices(playerView, { type: "load", shipId }).itemIds
  const options = colony.items
    .filter((item) => choices.includes(item.id))
    .map((item) => ({
      item,
      producer: gameDetails.players.find((p) => p.id === makerOf(item))?.alias ?? makerOf(item),
    }))
  return (
    <LoadPanel
      key={`${shipId}-${playerView.turn}-${order?.id ?? "draft"}`}
      name={`${SHIP_NAMES[ship.type]} ${ship.id}`}
      capacity={ship.cargoSize}
      used={ship.cargo.length}
      options={options}
      order={order}
      open={canTakeAction && ship.order === null && !competing.some((order) => order.shipId === shipId)}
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
function stationedLoader(view: PlayerView, shipId: ShipId, planetId: PlanetId): PlayerView["ships"][number] | undefined {
  return view.ships.find((ship) => ship.id === shipId && ship.ownerPlayerId === view.player.id && ship.planetId === planetId)
}

type LoadProps = {
  name: string
  used: number
  capacity: number
  options: ReadonlyArray<{ item: LocatedItem; producer: string }>
  order?: LoadOrder
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[]) => void
  cancel: (id: string) => void
}
export function LoadPanel({ name, capacity, used, options, order, open, pending, error, submit, cancel }: LoadProps): ReactElement {
  const { selected, toggle } = useItemSelection(options.map((o) => o.item.id))
  const planned = order?.itemIds.length ?? selected.length
  const title = order === undefined ? "Load cargo" : "Planned load"
  const disabled = !open || pending
  return (
    <section aria-label={title} className="mt-3 space-y-2 rounded-lg border border-border p-3 text-sm">
      <h3 className="font-heading font-semibold">
        {title} · {name}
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
        <LoadChoices options={options} disabled={disabled} selected={selected} toggle={toggle} free={capacity - used} submit={submit} />
      ) : (
        <>
          <ul>
            {options
              .filter(({ item }) => order.itemIds.includes(item.id))
              .map(({ item }) => (
                <li className="break-all" key={item.id}>
                  {itemName(item.type)} {item.id} · {item.ownerPlayerId === null ? "Public" : "Owned"}
                </li>
              ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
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

function LoadChoices({
  options,
  disabled,
  selected,
  toggle,
  free,
  submit,
}: Pick<LoadProps, "options" | "submit"> & {
  disabled: boolean
  selected: ItemId[]
  toggle: (id: ItemId, checked: boolean) => void
  free: number
}): ReactElement {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      {options.map(({ item, producer }) => (
        <label key={item.id} className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1"
            aria-label={`Load ${itemName(item.type)} ${item.id}`}
            checked={selected.includes(item.id)}
            disabled={!selected.includes(item.id) && selected.length >= free}
            onChange={(e) => {
              toggle(item.id, e.target.checked)
            }}
          />
          <span className="min-w-0">
            <span className="block break-all">
              {itemName(item.type)} {item.id}
            </span>
            <span className="text-muted-foreground">
              {item.ownerPlayerId === null ? "Public" : "Owned"} · {producer} · Turn {item.producedTurn}
            </span>
          </span>
        </label>
      ))}
      {options.length === 0 && <p>No eligible items.</p>}
      <Button
        size="sm"
        disabled={selected.length === 0 || selected.length > free}
        onClick={() => {
          submit(selected)
        }}
      >
        Submit load
      </Button>
    </fieldset>
  )
}
