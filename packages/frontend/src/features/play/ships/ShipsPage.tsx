import { Link } from "@tanstack/react-router"
import { cn } from "cn"
import { ArrowRight, CircleDot, Flag, LocateFixed, Navigation } from "lucide-react"
import { type ReactElement, useState } from "react"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { buttonVariants } from "@/components/button.tsx"
import { ScrollArea, ScrollBar } from "@/components/scroll-area.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/select.tsx"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import type { Destination } from "./destinations.ts"
import { ShipMarker } from "./ShipMarker.tsx"
import { arrivalTime } from "./shipPresentation.ts"
import { shipRows, type ShipRow } from "./shipRows.ts"
import { useStations } from "./stationedShips.ts"

const ORDERS = {
  [OrderType.MOVE_SHIP]: { Icon: ArrowRight, label: "Move" },
  [OrderType.CLAIM_PLANET]: { Icon: Flag, label: "Claim" },
}

const STATUS = {
  [NavigationStateType.STATIONED]: "Stationed",
  [NavigationStateType.IN_TRANSIT]: "In transit",
}

export function ShipsPage(): ReactElement {
  const { gameDetails, playerView } = usePlayGameContext()
  const [owner, setOwner] = useState<PlayerId | "all">("all")
  const [status, setStatus] = useState<NavigationStateType | "all">("all")
  const rows = shipRows(useStations())

  const matches = rows.filter(
    ({ entry }) => (owner === "all" || owner === entry.ship.ownerPlayerId) && (status === "all" || status === entry.ship.navigation.type),
  )
  const owners = [
    { value: "all", label: "All players" },
    { value: playerView.player.id, label: "My ships" },
    ...gameDetails.players.filter(({ id }) => id !== playerView.player.id).map(({ id, alias }) => ({ value: id, label: alias })),
  ] as const

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 py-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-center gap-4">
        <h2 className="mr-auto flex items-baseline gap-2 font-heading text-2xl font-semibold">
          Ships
          <span aria-live="polite" className="text-sm font-normal tabular-nums text-muted-foreground">
            {matches.length === rows.length ? rows.length : `${matches.length} of ${rows.length}`}
          </span>
        </h2>
        <ShipFilter label="Owner" value={owner} items={owners} onChange={setOwner} />
        <ShipFilter
          label="Status"
          value={status}
          items={[
            { value: "all", label: "All statuses" },
            { value: NavigationStateType.STATIONED, label: STATUS.STATIONED },
            { value: NavigationStateType.IN_TRANSIT, label: STATUS.IN_TRANSIT },
          ]}
          onChange={setStatus}
        />
      </header>
      <ShipsTable rows={matches} />
    </section>
  )
}

function ShipFilter<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string
  value: T
  items: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}): ReactElement {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <Select<T>
        value={value}
        items={items}
        onValueChange={(next) => {
          if (next !== null) {
            onChange(next)
          }
        }}
      >
        <SelectTrigger aria-label={label} className="min-w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function ShipsTable({ rows }: { rows: readonly ShipRow[] }): ReactElement {
  return (
    <ScrollArea
      className="min-h-0 min-w-0 flex-1 rounded-xl border border-border/70 bg-card/30"
      scrollbarStyle={{ top: "2.75rem", height: "auto" }}
    >
      <table aria-label="Visible ships" className="w-full min-w-[56rem] table-fixed border-collapse text-left text-sm whitespace-nowrap">
        <colgroup>
          <col className="w-[17%]" />
          <col className="w-[11%]" />
          <col className="w-[15%]" />
          <col className="w-[12%]" />
          <col className="w-[25%]" />
          <col className="w-[20%]" />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
          <tr>
            {["Ship", "Owner", "Status", "Order", "Navigation", "Arrives in"].map((label) => (
              <th key={label} scope="col" className="px-4 py-3 font-medium text-muted-foreground">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <ShipTableRow key={row.entry.ship.id} row={row} />
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                No matching ships
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

function ShipTableRow({ row }: { row: ShipRow }): ReactElement {
  const { entry, origin, order, destination } = row
  const { gameDetails } = usePlayGameContext()
  const { navigation } = entry.ship
  const inTransit = navigation.type === NavigationStateType.IN_TRANSIT
  const StatusIcon = inTransit ? Navigation : CircleDot
  return (
    <tr
      className={cn(
        "border-t border-border/50 [&>td]:px-4 [&>td]:py-3 [&>td]:text-foreground",
        order !== undefined && [orderStyle.committed.outline, "bg-amber-400/5 text-amber-400/10"],
      )}
    >
      <td>
        <span className="flex items-center gap-3 font-semibold">
          <ShipMarker size={32} type={entry.ship.type} own={entry.own} color={entry.color} />
          {entry.name}
        </span>
      </td>
      <td className="wrap-anywhere whitespace-normal">{entry.ownerName}</td>
      <td>
        <span className="flex items-center gap-2">
          <StatusIcon aria-hidden className="size-4 text-muted-foreground" />
          {STATUS[navigation.type]}
        </span>
      </td>
      <td>
        <ShipOrder order={order} />
      </td>
      <td>
        <div className="flex items-center gap-3">
          <BodyLink destination={origin} />
          {destination !== undefined && (
            <>
              {order === OrderType.MOVE_SHIP ? (
                <svg
                  aria-label="Committed destination"
                  role="img"
                  className="shrink-0"
                  width="24"
                  height="16"
                  fill="none"
                  stroke={orderStyle.committed.color}
                  strokeWidth="1.5"
                >
                  <path d="M1 8h21" strokeDasharray="3 2" />
                  <path d="m16 2 6 6-6 6" />
                </svg>
              ) : (
                <ArrowRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              )}
              <BodyLink destination={destination} />
            </>
          )}
        </div>
      </td>
      <td>
        <div className="flex items-center gap-3 tabular-nums">
          {inTransit ? <span>{arrivalTime(navigation)}</span> : <span className="text-muted-foreground">—</span>}
          <Link
            to="/games/$gameId/play/galaxy"
            params={{ gameId: gameDetails.id }}
            search={{ shipId: entry.ship.id }}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto")}
          >
            <LocateFixed aria-hidden /> Locate
          </Link>
        </div>
      </td>
    </tr>
  )
}

function ShipOrder({ order }: { order: ShipRow["order"] }): ReactElement {
  if (order === undefined) {
    return <span className="text-muted-foreground">—</span>
  }
  const { Icon, label } = ORDERS[order]
  return (
    <span className="flex items-center gap-2">
      <Icon aria-hidden className="size-4" color={orderStyle.committed.color} />
      {label}
    </span>
  )
}

function BodyLink({ destination }: { destination: Destination }): ReactElement {
  const { gameDetails } = usePlayGameContext()
  return (
    <span className="inline-flex flex-col">
      <span className="wrap-anywhere whitespace-normal">{destination.body.name}</span>
      <Link
        to="/games/$gameId/play/galaxy"
        params={{ gameId: gameDetails.id }}
        search={destination.ref.type === BodyRefType.PLANET ? { planetId: destination.ref.planetId } : { starId: destination.ref.starId }}
        className="text-xs font-medium text-sky-400 tabular-nums underline decoration-sky-400/60 underline-offset-4 hover:text-sky-300"
      >
        {destination.coordinates}
      </Link>
    </span>
  )
}
