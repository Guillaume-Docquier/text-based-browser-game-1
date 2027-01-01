import type { ResourceView } from "@api-types"
import { Dialog } from "@base-ui/react/dialog"
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, MoveRight } from "lucide-react"
import { type ReactElement, type ReactNode, useState } from "react"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { Button } from "@/components/button.tsx"
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/select.tsx"
import type { SubmitOrderAction } from "../actions/useSubmitOrderAction.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { ShipMarker } from "../ships/ShipMarker.tsx"
import { CargoGrid } from "./CargoGrid.tsx"
import { formatTurns, travelTurns, useInventories, type CargoInventory } from "./useCargo.ts"

const cargoButtonClass = "px-2 @max-[16rem]:px-1 @max-[16rem]:text-xs @max-[13.5rem]:h-11 @max-[13.5rem]:flex-col @max-[13.5rem]:gap-0"

type TransferInventories = { from?: InventoryRef; to?: InventoryRef }
type TransferField = keyof TransferInventories
type TransferProps = { planetId: PlanetId; initial: InventoryRef; action: SubmitOrderAction }

export function TransferCargo(props: TransferProps): ReactElement {
  const { canChangeOrders, worldView } = usePlayGameContext()
  const [open, setOpen] = useState(false)
  const disabled = !canChangeOrders || props.action.isPending
  return (
    <Dialog.Root<TransferField>
      open={open}
      onOpenChange={(next) => {
        if (!props.action.isPending) {
          setOpen(next)
        }
      }}
    >
      {({ payload }) => (
        <>
          <div className="@container grid grid-cols-2 gap-2">
            <Dialog.Trigger
              payload="from"
              render={<Button variant="secondary" size="sm" className={cargoButtonClass} />}
              disabled={disabled}
            >
              <ArrowUpRight aria-hidden strokeWidth={2.5} />
              Send cargo
            </Dialog.Trigger>
            <Dialog.Trigger payload="to" render={<Button variant="secondary" size="sm" className={cargoButtonClass} />} disabled={disabled}>
              <ArrowDownLeft aria-hidden strokeWidth={2.5} />
              Receive cargo
            </Dialog.Trigger>
          </div>
          {open && payload !== undefined && (
            <TransferEditor
              key={`${worldView.turn}-${payload}`}
              {...props}
              initialField={payload}
              close={() => {
                setOpen(false)
              }}
            />
          )}
        </>
      )}
    </Dialog.Root>
  )
}

function TransferEditor({
  planetId,
  initial,
  initialField,
  action,
  close,
}: TransferProps & { initialField: TransferField; close: () => void }): ReactElement {
  const { canChangeOrders } = usePlayGameContext()
  const inventories = useInventories(planetId)
  const [fields, setFields] = useState<TransferInventories>({ [initialField]: initial })
  const [ids, setIds] = useState<ResourceId[]>([])
  const [error, setError] = useState<string>()
  const { from, to } = fields
  const source = selectedInventory(inventories, from)
  const recipient = selectedInventory(inventories, to)
  const { selected, full, fits } = transferSelection(source, recipient, ids)
  const valid = canChangeOrders && !action.isPending && fits

  function changeInventories(next: TransferInventories): void {
    setFields(next)
    setIds([])
    setError(undefined)
  }

  function toggle(item: ResourceView): void {
    setError(undefined)
    setIds(ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])
  }

  function submit(): void {
    if (!valid || source === undefined || recipient === undefined) {
      return
    }
    setError(undefined)
    action.submit(
      { type: OrderType.TRANSFER_CARGO, from: source.ref, to: recipient.ref, resourceIds: selected.map((item) => item.id) },
      {
        onSuccess: close,
        onError: ({ message }) => {
          setError(message)
        },
      },
    )
  }

  return (
    <TransferDialog>
      <fieldset
        disabled={action.isPending}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)] grid-rows-[auto_auto_auto] gap-x-2 sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)] sm:gap-x-4"
      >
        <section aria-label="Source inventory" className="row-span-3 grid min-w-0 grid-rows-subgrid">
          <InventoryPicker
            label="From"
            choices={inventoryChoices(inventories, to)}
            value={source}
            choose={(ref) => {
              changeInventories({ from: ref, to })
            }}
          />
          {source !== undefined && (
            <>
              <PreviewFacts item={source} selected={selected} incoming={false} />
              <CargoGrid
                plan={source.plan}
                warehouse={source.entry === undefined}
                source={{ available: source.plan.available, selected, toggle, full }}
              />
            </>
          )}
        </section>
        <TransferDirection
          swap={() => {
            changeInventories({ from: to, to: from })
          }}
        />
        <section aria-label="Destination inventory" className="row-span-3 grid min-w-0 grid-rows-subgrid">
          <InventoryPicker
            label="To"
            choices={inventoryChoices(inventories, from)}
            value={recipient}
            choose={(ref) => {
              changeInventories({ from, to: ref })
            }}
          />
          {recipient !== undefined && (
            <>
              <PreviewFacts item={recipient} selected={selected} incoming />
              <CargoGrid plan={recipient.plan} warehouse={recipient.entry === undefined} receiving={{ selected, toggle }} />
            </>
          )}
        </section>
      </fieldset>
      <p role="alert" hidden={error === undefined} className="mt-4 text-sm text-destructive">
        {error}
      </p>
      <div className="mt-6 flex justify-end gap-3 border-t pt-5">
        <Dialog.Close disabled={action.isPending} render={<Button variant="outline" className="px-6" />}>
          Cancel
        </Dialog.Close>
        <Button className="px-6" disabled={!valid} onClick={submit}>
          Submit transfer
        </Button>
      </div>
    </TransferDialog>
  )
}

function TransferDialog({ children }: { children: ReactNode }): ReactElement {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs" />
      <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-3 text-card-foreground shadow-2xl sm:px-8 sm:py-6">
        <Dialog.Title className="mb-6 font-heading text-2xl font-semibold">Transfer cargo</Dialog.Title>
        {children}
      </Dialog.Popup>
    </Dialog.Portal>
  )
}

function TransferDirection({ swap }: { swap: () => void }): ReactElement {
  return (
    <div className="row-span-3 grid grid-rows-subgrid justify-items-center">
      <Button variant="outline" size="icon" className="mt-9.5 self-start" aria-label="Swap inventories" onClick={swap}>
        <ArrowLeftRight />
      </Button>
      <MoveRight
        role="img"
        aria-label="Transfer direction"
        className="row-start-3 size-7 self-center"
        style={{ color: orderStyle.draft.color }}
      />
    </div>
  )
}

function transferSelection(
  source: CargoInventory | undefined,
  recipient: CargoInventory | undefined,
  ids: readonly ResourceId[],
): { selected: ResourceView[]; full: boolean; fits: boolean } {
  const selected = source?.plan.available.filter((item) => ids.includes(item.id)) ?? []
  const limit = recipient?.plan.free ?? 0
  return { selected, full: selected.length >= limit, fits: selected.length > 0 && selected.length <= limit }
}

function inventoryChoices(inventories: CargoInventory[], excluded: InventoryRef | undefined): CargoInventory[] {
  if (excluded === undefined) {
    return inventories
  }
  return inventories.filter((item) => !InventoryRef.equals(item.ref, excluded))
}

function selectedInventory(choices: CargoInventory[], ref: InventoryRef | undefined): CargoInventory | undefined {
  if (ref === undefined) {
    return undefined
  }
  return choices.find((item) => InventoryRef.equals(item.ref, ref))
}

function InventoryPicker({
  label,
  choices,
  value,
  choose,
}: {
  label: "From" | "To"
  choices: CargoInventory[]
  value: CargoInventory | undefined
  choose: (ref: InventoryRef) => void
}): ReactElement {
  return (
    <div className="space-y-2">
      <p className="font-heading font-semibold">{label}</p>
      <Select
        value={value?.name ?? null}
        onValueChange={(name) => {
          const next = choices.find((choice) => choice.name === name)
          if (next !== undefined) {
            choose(next.ref)
          }
        }}
      >
        <SelectTrigger aria-label={label} className="w-full rounded-md border-border data-[size=default]:h-12">
          <SelectValue placeholder="Choose inventory">{value !== undefined ? <InventoryLabel item={value} /> : null}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {choices.map((item) => (
            <SelectItem key={item.name} value={item.name}>
              <InventoryLabel item={item} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function InventoryLabel({ item }: { item: CargoInventory }): ReactElement {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {item.entry !== undefined && <ShipMarker size={24} type={item.entry.ship.type} color={item.entry.color} own />}
      <span className="truncate">{item.name}</span>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {item.plan.occupied}/{Number.isFinite(item.capacity) ? item.capacity : "∞"}
      </span>
    </span>
  )
}

function PreviewFacts({ item, selected, incoming }: { item: CargoInventory; selected: ResourceView[]; incoming: boolean }): ReactElement {
  if (item.entry === undefined) {
    return <div className="h-12" />
  }
  const { ship, departure } = item.entry
  const { plan } = item
  const cargo = plan.projected
  const preview = incoming ? [...cargo, ...selected] : cargo.filter((item) => !selected.includes(item))
  const target = departure?.state === "committed" ? departure.destination : undefined
  const before = travelTurns(ship, target, cargo)
  const after = travelTurns(ship, target, preview)
  const mass = ShipRules.totalMass(ship, preview)
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 py-2 text-sm text-muted-foreground">
      <span>
        Mass{" "}
        <strong className="ml-1 text-foreground" style={{ color: selected.length > 0 ? orderStyle.draft.color : undefined }}>
          {mass}
        </strong>
      </span>
      {before !== undefined && after !== undefined && before !== after && (
        <span>
          Travel time <strong className="text-foreground">{formatTurns(before)}</strong> →{" "}
          <strong style={{ color: orderStyle.draft.color }}>{formatTurns(after)}</strong>
        </span>
      )}
    </div>
  )
}
