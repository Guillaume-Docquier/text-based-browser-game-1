import type { UnloadOrder } from "@api-types"
import { useState, type ReactElement } from "react"
import type { Item, ItemId } from "shared/domain/world/Item.ts"
import { itemName, makerOf } from "shared/domain/world/Item.ts"
import { SHIP_NAMES, type ShipId } from "shared/domain/world/ships/Ship.ts"
import type { BodyRef } from "shared/domain/world/ships/travel.ts"
import { OutputOwnershipSchema, type OutputOwnership } from "shared/domain/world/warehouse.ts"
import { Button } from "@/components/button.tsx"
import { usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { useUnloadItems } from "@/lib/api/useUnloadItems.ts"
import { inventoryChoices } from "../inventoryChoices.ts"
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
  if ((body.kind === "planet" ? ship.planetId : ship.starId) !== body.id) {
    return null
  }
  const order = playerView.unloadOrders.find((o) => o.shipId === ship.id)
  const choices = inventoryChoices(playerView, { type: "unload", shipId })
  const outputs = order === undefined ? choices.outputs : [order.output]
  const target = { gameId: playerView.gameId, turn: playerView.turn }
  return (
    <UnloadPanel
      key={`${shipId}-${playerView.turn}-${order?.id ?? "draft"}`}
      shipName={`${SHIP_NAMES[ship.type]} ${ship.id}`}
      station={`${body.name} · ${body.coordinates}`}
      sun={body.kind === "star"}
      cargo={ship.cargo}
      eligibleItemIds={choices.itemIds}
      players={gameDetails.players}
      outputs={outputs}
      order={order}
      open={canTakeAction}
      pending={mutation.isPending}
      error={mutation.error?.message}
      submit={(itemIds, output) => {
        mutation.mutate({ ...target, action: "submit", shipId, itemIds, output, destination: { kind: body.kind, id: body.id } })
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
  eligibleItemIds: readonly ItemId[]
  outputs: readonly OutputOwnership[]
  order: UnloadOrder | undefined
  open: boolean
  pending: boolean
  error?: string
  submit: (ids: ItemId[], output: OutputOwnership) => void
  cancel: (id: string) => void
}
export function UnloadPanel({
  shipName,
  station,
  sun,
  cargo,
  eligibleItemIds,
  players,
  outputs,
  order,
  open,
  pending,
  error,
  submit,
  cancel,
}: Props): ReactElement | null {
  const [choice, setChoice] = useState<OutputOwnership>("owner")
  const { selected: chosen, toggle } = useItemSelection(eligibleItemIds)
  const ids = order?.itemIds ?? chosen,
    retained = cargo.filter((i) => !ids.includes(i.id))
  const output = order?.output ?? (outputs.includes(choice) ? choice : outputs[0])
  if (output === undefined) {
    return null
  }
  const outputName = (value: OutputOwnership): string => (sun ? "Sun deliveries" : value === "public" ? "Public" : "Colony owner")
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
          cargo={cargo.filter((item) => eligibleItemIds.includes(item.id))}
          players={players}
          outputs={outputs}
          output={output}
          outputName={outputName}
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
          destinationLabel={outputName(output)}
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
  outputs,
  output,
  outputName,
  setChoice,
  chosen,
  toggle,
  submit,
  disabled,
}: Pick<Props, "cargo" | "players" | "outputs" | "submit"> & {
  output: OutputOwnership
  outputName: (value: OutputOwnership) => string
  setChoice: (value: OutputOwnership) => void
  chosen: ItemId[]
  toggle: (id: ItemId, checked: boolean) => void
  disabled: boolean
}): ReactElement {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <label className="block">
        Delivery ownership
        <select
          className="ml-2 rounded border border-border bg-background p-1"
          value={output}
          onChange={(e) => {
            setChoice(OutputOwnershipSchema.parse(e.target.value))
          }}
        >
          {outputs.map((p) => (
            <option value={p} key={p}>
              {outputName(p)}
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
          submit(chosen, output)
        }}
      >
        Submit unload
      </Button>
    </fieldset>
  )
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
