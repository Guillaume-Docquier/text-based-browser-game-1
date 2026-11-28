import { useState, type ReactElement } from "react"
import type { Item, ItemId } from "shared/domain/world/Item.ts"
import { Pile, itemName, makerOf } from "shared/domain/world/Item.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { BodyRef } from "shared/domain/world/ships/travel.ts"
import { unloadPiles, type UnloadOrder } from "shared/domain/world/ships/UnloadOrder.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useUnloadItems } from "@/lib/api/useUnloadItems.ts"
import { useItemSelection } from "../useItemSelection.ts"

export function ShipUnload({
  shipId,
  body,
}: {
  shipId: ShipId
  body: BodyRef & { name: string; coordinates: string }
}): ReactElement | null {
  const { playerView, canTakeAction, gameDetails } = usePlayGameContext(),
    mutation = useUnloadItems(playerView.gameId)
  const ship = playerView.ships.find((s) => s.id === shipId && s.ownerPlayerId === playerView.player.id)
  if (playerView.turn === null || ship === undefined || ship.cargo.length === 0) {
    return null
  }
  const colonyOwner =
    body.kind === "planet" ? playerView.galaxy.systems.flatMap((s) => s.planets).find((p) => p.id === body.id)?.ownerPlayerId : undefined
  const piles = unloadPiles({ ...ship, itemIds: ship.cargo.map((i) => i.id) }, playerView.player.id, body, colonyOwner)
  if (piles.length === 0) {
    return null
  }
  const order = playerView.unloadOrders.find((o) => o.shipId === ship.id)
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  const unavailable =
    ship.order !== null || playerView.loadOrders.some((o) => o.shipId === shipId) || playerView.claimOrders.some((o) => o.shipId === shipId)
  return (
    <UnloadPanel
      key={`${shipId}-${playerView.turn}-${order?.id ?? "draft"}`}
      shipName={`${SHIP_NAMES[ship.type]} ${ship.id}`}
      station={`${body.name} · ${body.coordinates}`}
      sun={body.kind === "star"}
      cargo={ship.cargo}
      players={gameDetails.players}
      piles={piles}
      order={order}
      open={canTakeAction && !unavailable}
      pending={mutation.isPending}
      error={mutation.error?.message}
      submit={(itemIds, pile) => {
        mutation.mutate({ ...target, action: "submit", shipId, itemIds, pile, destination: { kind: body.kind, id: body.id } })
      }}
      cancel={(orderId) => {
        mutation.mutate({ ...target, action: "cancel", orderId })
      }}
    />
  )
}
type Props = {
  shipName: string
  station: string
  sun: boolean
  cargo: readonly Item[]
  players: ReadonlyArray<{ id: string; alias: string }>
  piles: readonly Pile[]
  order: UnloadOrder | undefined
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[], pile: Pile) => void
  cancel: (id: string) => void
}
export function UnloadPanel({
  shipName,
  station,
  sun,
  cargo,
  players,
  piles,
  order,
  open,
  pending,
  error,
  submit,
  cancel,
}: Props): ReactElement {
  const [choice, setChoice] = useState<Pile>(Pile.DROP_OFF)
  const { selected: chosen, toggle } = useItemSelection(cargo.map((item) => item.id))
  const ids = order?.itemIds ?? chosen,
    retained = cargo.filter((i) => !ids.includes(i.id))
  const pile = order?.pile ?? (piles.includes(choice) ? choice : Pile.DROP_OFF)
  const pileName = (p: Pile): string => unloadPileName(p, sun)
  const disabled = !open || pending
  const title = order === undefined ? "Unload cargo" : "Planned unload"
  return (
    <section aria-label={title} className="mt-3 space-y-2 rounded-lg border border-border p-3 text-sm">
      <h3 className="font-heading font-semibold">
        {title} · {shipName}
      </h3>
      <p>{station}</p>
      {order === undefined ? (
        <UnloadChoices
          cargo={cargo}
          players={players}
          piles={piles}
          pile={pile}
          pileName={pileName}
          setChoice={setChoice}
          chosen={chosen}
          toggle={toggle}
          submit={submit}
          disabled={disabled}
        />
      ) : (
        <PlannedUnload
          cargo={cargo}
          ids={ids}
          destinationLabel={pileName(pile)}
          disabled={disabled}
          onCancel={() => {
            cancel(order.id)
          }}
        />
      )}
      {ids.length > 0 && <RemainingCargo retained={retained} />}
      {error !== undefined && <p role="alert">{error}</p>}
    </section>
  )
}

function RemainingCargo({ retained }: { retained: readonly Item[] }): ReactElement {
  return (
    <section aria-label="Remaining cargo">
      <h4 className="font-medium">Remaining aboard · {retained.length}</h4>
      {retained.length === 0 ? (
        <p>Empty</p>
      ) : (
        <ul className="break-all">
          {retained.map((item) => (
            <li key={item.id}>
              {itemName(item.type)} {item.id}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
function UnloadChoices({
  cargo,
  players,
  piles,
  pile,
  pileName,
  setChoice,
  chosen,
  toggle,
  submit,
  disabled,
}: Pick<Props, "cargo" | "players" | "piles" | "submit"> & {
  pile: Pile
  pileName: (pile: Pile) => string
  setChoice: (pile: Pile) => void
  chosen: ItemId[]
  toggle: (id: ItemId, checked: boolean) => void
  disabled: boolean
}): ReactElement {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <label className="block">
        Destination pile
        <select
          className="ml-2 rounded border border-border bg-background p-1"
          value={pile}
          onChange={(e) => {
            setChoice(e.target.value === Pile.PICKUP ? Pile.PICKUP : Pile.DROP_OFF)
          }}
        >
          {piles.map((p) => (
            <option value={p} key={p}>
              {pileName(p)}
            </option>
          ))}
        </select>
      </label>
      {cargo.map((item) => (
        <label key={item.id} className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1"
            aria-label={`Unload ${itemName(item.type)} ${item.id}`}
            checked={chosen.includes(item.id)}
            onChange={(e) => {
              toggle(item.id, e.target.checked)
            }}
          />
          <span className="min-w-0">
            <span className="block break-all">
              {itemName(item.type)} {item.id}
            </span>
            <span className="text-muted-foreground">
              {item.type === "METAL" ? "Producer" : "Refinery owner"} {players.find((p) => p.id === makerOf(item))?.alias ?? makerOf(item)}{" "}
              · Turn {item.producedTurn}
            </span>
          </span>
        </label>
      ))}
      <Button
        size="sm"
        disabled={chosen.length === 0}
        onClick={() => {
          submit(chosen, pile)
        }}
      >
        Submit unload
      </Button>
    </fieldset>
  )
}

function unloadPileName(pile: Pile, sun: boolean): string {
  if (pile === Pile.PICKUP) {
    return "Public pickup"
  }
  return sun ? "Public drop-off" : "Private drop-off"
}
function PlannedUnload({
  cargo,
  ids,
  destinationLabel,
  disabled,
  onCancel,
}: Pick<Props, "cargo"> & {
  ids: readonly ItemId[]
  destinationLabel: string
  disabled: boolean
  onCancel: () => void
}): ReactElement {
  return (
    <>
      <p>
        {destinationLabel} · {ids.length} selected
      </p>
      <ul className="break-all">
        {ids.map((id) => (
          <li key={id}>
            {itemName(cargo.find((i) => i.id === id)?.type ?? "METAL")} {id}
          </li>
        ))}
      </ul>
      <Button variant="outline" size="sm" disabled={disabled} onClick={onCancel}>
        Cancel unload
      </Button>
    </>
  )
}
