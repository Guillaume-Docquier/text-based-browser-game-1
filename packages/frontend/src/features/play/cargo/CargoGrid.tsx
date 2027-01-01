import type { ResourceView, ShipView } from "@api-types"
import { cn } from "cn"
import { ArrowDownLeft, ArrowUpRight } from "lucide-react"
import type { ReactElement } from "react"
import type { ResourceId } from "shared/domain/world/resources/ResourceId.ts"
import type { InventoryPlan } from "shared/game-rules/resources/InventoryRules.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import type { SelectionControls } from "../planets/usePlanetSelection.ts"
import { RESOURCE_PRESENTATION } from "./resourcePresentation.tsx"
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
  receiving?: Pick<DraftSelection, "selected" | "toggle">
}

export function CargoGrid({ plan, warehouse = false, inspect, source, receiving }: GridProps): ReactElement {
  const editor = source !== undefined || receiving !== undefined
  const retained = warehouse ? plan.actual : plan.retained
  const free = warehouse ? 0 : Math.max(0, plan.free - (receiving?.selected.length ?? 0))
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
        {receiving?.selected.map((item) => (
          <button
            key={item.id}
            aria-label={`Remove ${RESOURCE_PRESENTATION[item.type].name} from transfer`}
            className={cn(size, "cursor-pointer rounded-md enabled:hover:ring-1")}
            onClick={() => {
              receiving.toggle(item)
            }}
          >
            <CargoTile item={item} direction="incoming" draft />
          </button>
        ))}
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
  const { name } = RESOURCE_PRESENTATION[item.type]
  const tile = <CargoTile item={item} direction={outgoing ? "outgoing" : undefined} />
  if (inspect !== undefined) {
    return (
      <button
        aria-label={outgoing ? `${name} outgoing` : name}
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

function IncomingCargo({ items, size }: { items: readonly ResourceView[]; size: string }): ReactElement {
  return (
    <>
      {items.map((item) => (
        <div className={size} key={item.id}>
          <CargoTile item={item} direction="incoming" />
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
          <CargoTile item={item} direction="outgoing" />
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
  const { name } = RESOURCE_PRESENTATION[item.type]
  const selected = source.selected.includes(item)
  return (
    <button
      aria-label={outgoing ? `${name} committed outgoing` : name}
      aria-pressed={selected}
      disabled={!source.available.includes(item) || (source.full && !selected)}
      onClick={() => {
        source.toggle(item)
      }}
      className={cn(size, "cursor-pointer rounded-md enabled:hover:ring-1 disabled:cursor-default", !outgoing && "disabled:opacity-50")}
    >
      <CargoTile item={item} direction={outgoing || selected ? "outgoing" : undefined} draft={selected} />
    </button>
  )
}

const tileClass = "relative grid size-full place-items-center rounded-md border bg-white/5"
const directionIcons = { outgoing: ArrowUpRight, incoming: ArrowDownLeft }

function CargoTile({
  item,
  direction,
  draft = false,
}: {
  item: ResourceView
  direction?: keyof typeof directionIcons | undefined
  draft?: boolean
}): ReactElement {
  const { name, Icon } = RESOURCE_PRESENTATION[item.type]
  if (direction === undefined) {
    return (
      <span role="img" aria-label={name} className={tileClass}>
        <Icon />
      </span>
    )
  }

  const DirectionIcon = directionIcons[direction]
  const status = draft ? "draft" : "committed"
  const color = orderStyle[status].color
  return (
    <span
      role="img"
      aria-label={`${name} ${status} ${direction}`}
      className={cn(
        tileClass,
        draft
          ? "border-dashed bg-sky-400/15"
          : "bg-[repeating-linear-gradient(135deg,#fde04712_0_2px,transparent_2px_6px)] bg-yellow-400/10",
        direction === "outgoing" && !draft && "[&>svg]:opacity-55",
      )}
      style={{ borderColor: color }}
    >
      <Icon />
      <span
        aria-hidden
        className="absolute -top-0.5 -right-0.5 size-[36%] min-h-4 min-w-4 rounded-[3px] text-black"
        style={{ backgroundColor: color }}
      >
        <DirectionIcon className="size-full" strokeWidth={3} />
      </span>
    </span>
  )
}
