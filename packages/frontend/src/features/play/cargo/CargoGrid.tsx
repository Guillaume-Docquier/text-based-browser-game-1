import type { ResourceView, ShipView } from "@api-types"
import { cn } from "cn"
import type { ReactElement } from "react"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import type { InventoryPlan } from "shared/game-rules/resources/InventoryRules.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import type { SelectionControls } from "../planets/usePlanetSelection.ts"
import { useCargo } from "./useCargo.ts"

export function CargoCells({ ship }: { ship: ShipView }): ReactElement {
  const plan = useCargo(ship)
  return (
    <span aria-hidden className="mt-1 flex flex-wrap gap-0.5">
      {plan.retained.map((item) => (
        <span key={item.id} className="h-2 w-2.5 rounded-[1px] bg-current opacity-80" />
      ))}
      {plan.incoming.map((item) => (
        <span
          key={item.id}
          className="h-2 w-2.5 rounded-[1px] border bg-[repeating-linear-gradient(135deg,currentColor_0_1px,transparent_1px_3px)]"
          style={{ color: orderStyle.committed.color }}
        />
      ))}
      {Array.from({ length: plan.free }, (_, index) => (
        <span key={index} className="h-2 w-2.5 rounded-[1px] border border-current opacity-60" />
      ))}
    </span>
  )
}

type DraftSelection = {
  available: readonly ResourceView[]
  selected: readonly ResourceView[]
  full: boolean
  toggle: (item: ResourceView) => void
}
type GridProps = {
  plan: InventoryPlan
  warehouse?: boolean
  inspect?: SelectionControls<ResourceId>
  source?: DraftSelection
  receiving?: readonly ResourceView[]
}

export function CargoGrid({ plan, warehouse = false, inspect, source, receiving }: GridProps): ReactElement {
  const editor = source !== undefined || receiving !== undefined
  const retained = warehouse ? plan.actual : plan.retained
  const free = warehouse ? 0 : Math.max(0, plan.free - (receiving?.length ?? 0))
  const size = tileSize(editor, warehouse)
  return (
    <div className="space-y-2.5">
      <div
        className={cn(
          editor ? "grid grid-cols-4 gap-2 rounded-lg bg-background/70 p-2" : "flex flex-wrap",
          warehouse ? "gap-2" : "gap-1.5",
        )}
      >
        {retained.map((item) => (
          <InventoryItem key={item.id} item={item} size={size} outgoing={plan.outgoing.includes(item)} inspect={inspect} source={source} />
        ))}
        <IncomingCargo items={plan.incoming} size={size} />
        <IncomingCargo items={receiving ?? []} size={size} draft />
        <EmptySlots count={free} size={size} />
      </div>
      {!warehouse && <OutgoingCargo items={plan.outgoing} editor={editor} />}
    </div>
  )
}

function tileSize(editor: boolean, warehouse: boolean): string {
  if (editor) {
    return "aspect-square w-full"
  }
  return warehouse ? "size-12" : "size-8"
}

function InventoryItem({
  item,
  size,
  outgoing,
  source,
  inspect,
}: {
  item: ResourceView
  size: string
  outgoing: boolean
  source: DraftSelection | undefined
  inspect: SelectionControls<ResourceId> | undefined
}): ReactElement {
  if (source !== undefined) {
    return <SourceItem item={item} size={size} outgoing={outgoing} source={source} />
  }
  const tile = <CargoTile direction={outgoing ? "↗" : undefined} />
  if (inspect !== undefined) {
    return (
      <button
        aria-label={outgoing ? "Metal outgoing" : "Metal"}
        className={cn(size, "cursor-pointer rounded-md hover:ring-1 aria-pressed:bg-primary aria-pressed:ring-1")}
        aria-pressed={inspect.selected === item.id}
        onClick={() => {
          inspect.onSelect(item.id)
        }}
        onMouseEnter={() => {
          inspect.onPreview(item.id)
        }}
        onMouseLeave={() => {
          inspect.onPreview(undefined)
        }}
      >
        {tile}
      </button>
    )
  }

  return <div className={size}>{tile}</div>
}

function EmptySlots({ count, size }: { count: number; size: string }): ReactElement {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          role="img"
          aria-label="Empty cargo slot"
          className={cn(size, "rounded-md border border-dashed border-white/25 bg-black/20")}
        />
      ))}
    </>
  )
}

function IncomingCargo({ items, size, draft = false }: { items: readonly ResourceView[]; size: string; draft?: boolean }): ReactElement {
  return (
    <>
      {items.map((item) => (
        <div className={size} key={item.id}>
          <CargoTile direction="↙" draft={draft} />
        </div>
      ))}
    </>
  )
}

function OutgoingCargo({ items, editor }: { items: ResourceView[]; editor: boolean }): ReactElement | null {
  if (items.length === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap gap-1.5 border-t pt-2.5">
      {items.map((item) => (
        <div key={item.id} className={editor ? "size-11" : "size-8"}>
          <CargoTile direction="↗" />
        </div>
      ))}
    </div>
  )
}

function SourceItem({
  item,
  size,
  outgoing,
  source,
}: {
  item: ResourceView
  size: string
  outgoing: boolean
  source: DraftSelection
}): ReactElement {
  const selected = source.selected.includes(item)
  return (
    <button
      aria-label={outgoing ? "Metal committed outgoing" : "Metal"}
      aria-pressed={selected}
      disabled={!source.available.includes(item) || (source.full && !selected)}
      onClick={() => {
        source.toggle(item)
      }}
      className={cn(size, "cursor-pointer rounded-md enabled:hover:ring-1 disabled:cursor-default", !outgoing && "disabled:opacity-50")}
    >
      <CargoTile direction={outgoing || selected ? "↗" : undefined} draft={selected} />
    </button>
  )
}

const tileClass = "relative grid size-full place-items-center rounded-md border bg-white/5"
const directionNames = { "↗": "outgoing", "↙": "incoming" }

function CargoTile({ direction, draft = false }: { direction?: keyof typeof directionNames | undefined; draft?: boolean }): ReactElement {
  if (direction === undefined) {
    return (
      <span role="img" aria-label="Metal" className={tileClass}>
        <MetalIcon />
      </span>
    )
  }

  const status = draft ? "draft" : "committed"
  const color = orderStyle[status].color
  return (
    <span
      role="img"
      aria-label={`Metal ${status} ${directionNames[direction]}`}
      className={cn(
        tileClass,
        draft
          ? "border-dashed bg-sky-400/15"
          : "bg-[repeating-linear-gradient(135deg,#fde04712_0_2px,transparent_2px_6px)] bg-yellow-400/10",
        direction === "↗" && !draft && "[&_svg]:opacity-55",
      )}
      style={{ borderColor: color }}
    >
      <MetalIcon />
      <span
        aria-hidden
        className="absolute -top-0.5 -right-0.5 grid size-[34%] min-h-3 min-w-3 place-items-center rounded-[3px] font-sans text-xs leading-none font-bold text-black"
        style={{ backgroundColor: color }}
      >
        {direction}
      </span>
    </span>
  )
}

function MetalIcon(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="w-3/5">
      <path fill="#717780" d="M2 22 6 12 15 5 24 8 30 20 22 27 9 28Z" />
      <path fill="#b9bfc6" d="m6 12 9-7 9 3-7 6Z" />
      <path fill="#949ca6" d="m2 22 4-10 11 2-7 6Z" />
      <path fill="#555c65" d="m17 14 7-6 6 12-10-2Z" />
      <path fill="#424850" d="m10 20 10-2 10 2-8 7-13 1Z" />
      <path fill="#858e99" d="m9 28 1-8 10-2 2 9Z" />
      <path fill="#c4cbd3" d="m10 20 7-6 3 4Z" />
    </svg>
  )
}
