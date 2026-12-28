import { Link } from "@tanstack/react-router"
import { cn } from "cn"
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react"
import { type ReactElement, useState } from "react"
import type { GameId } from "shared/domain/games/GameId.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { Input } from "@/components/input.tsx"
import { ScrollArea, ScrollBar } from "@/components/scroll-area.tsx"
import { formatCount, PlayView } from "../components/PlayHeading.tsx"
import { usePlayGameContext } from "../PlayContext.tsx"
import { PlanetFilter, PlayerMarker } from "./PlanetFilter.tsx"
import { formatOutput, remainingDeposit } from "./planetOutput.ts"
import {
  filterPlanetRows,
  ownerOptions,
  planetRows,
  sortPlanetRows,
  type OwnerValue,
  type PlanetRow,
  type PlanetSort,
  type SortColumn,
} from "./planetRows.ts"

const VISIBILITY_OPTIONS = [
  { value: ObservationState.VISIBLE, label: "Visible" },
  { value: ObservationState.EXPLORED, label: "Previously seen" },
  { value: ObservationState.UNKNOWN, label: "Unknown" },
]

export function PlanetsPage(): ReactElement {
  const { gameDetails, worldView } = usePlayGameContext()
  const owners = ownerOptions(gameDetails.players)
  const [search, setSearch] = useState("")
  const [selectedOwners, setSelectedOwners] = useState<OwnerValue[]>(() => owners.map(({ value }) => value))
  const [visibility, setVisibility] = useState<ObservationState[]>([ObservationState.VISIBLE, ObservationState.EXPLORED])
  const [sort, setSort] = useState<PlanetSort>({ column: "owner", direction: "ascending" })
  const rows = planetRows(
    worldView.galaxy.systems.flatMap(({ planets }) => planets),
    owners,
    worldView.turn,
    worldView.buildings,
  )
  const filtered = filterPlanetRows(rows, search, selectedOwners, visibility)
  const sortedRows = sortPlanetRows(filtered, sort)

  function changeSort(column: SortColumn): void {
    setSort((currentSort) => ({
      column,
      direction: currentSort.column === column && currentSort.direction === "ascending" ? "descending" : "ascending",
    }))
  }

  return (
    <PlayView title="Planets" subtitle={formatCount(rows.length, "planet", filtered.length)}>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3 sm:px-6">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search planets"
              value={search}
              placeholder="Search name or coordinates…"
              className="rounded-lg border-input bg-input/30 pl-9"
              onChange={(event) => {
                setSearch(event.target.value)
              }}
            />
          </div>
          <PlanetFilter label="Owner" options={owners} selected={selectedOwners} onChange={setSelectedOwners} separatorBefore="unclaimed" />
          <PlanetFilter label="Visibility" options={VISIBILITY_OPTIONS} selected={visibility} onChange={setVisibility} />
        </div>
        <PlanetsTable gameId={gameDetails.id} rows={sortedRows} sort={sort} onSort={changeSort} />
      </div>
    </PlayView>
  )
}

function PlanetsTable({
  gameId,
  rows,
  sort,
  onSort,
}: {
  gameId: GameId
  rows: readonly PlanetRow[]
  sort: PlanetSort
  onSort: (column: SortColumn) => void
}): ReactElement {
  return (
    <ScrollArea
      className="min-h-36 min-w-0 flex-1 rounded-xl border border-border/70 bg-card/30"
      scrollbarStyle={{ top: "2.75rem", height: "auto" }}
    >
      <table aria-label="Planets" className="w-full min-w-[62rem] border-collapse text-sm whitespace-nowrap">
        <PlanetTableHeader sort={sort} onSort={onSort} />
        <PlanetTableBody gameId={gameId} rows={rows} />
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

function PlanetTableHeader({ sort, onSort }: { sort: PlanetSort; onSort: (column: SortColumn) => void }): ReactElement {
  return (
    <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
      <tr>
        <SortHeader label="Planet" column="planet" sort={sort} onSort={onSort} />
        <SortHeader label="Owner" column="owner" sort={sort} onSort={onSort} />
        <SortHeader label="Coordinates" column="coordinates" sort={sort} onSort={onSort} />
        <SortHeader label="Observation age" column="age" sort={sort} onSort={onSort} />
        <SortHeader label="Area" column="area" sort={sort} onSort={onSort} align="right" />
        <SortHeader label="Metal density" column="metalDensity" sort={sort} onSort={onSort} align="right" />
        <SortHeader label="Remaining deposit" column="metalDeposit" sort={sort} onSort={onSort} align="right" />
        <SortHeader label="Metal production" column="metalProduction" sort={sort} onSort={onSort} align="right" />
        <SortHeader label="Income" column="income" sort={sort} onSort={onSort} align="right" />
      </tr>
    </thead>
  )
}

function PlanetTableBody({ gameId, rows }: { gameId: GameId; rows: readonly PlanetRow[] }): ReactElement {
  if (rows.length === 0) {
    return (
      <tbody>
        <tr>
          <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
            No matching planets
          </td>
        </tr>
      </tbody>
    )
  }

  return (
    <tbody>
      {rows.map((row) => (
        <PlanetTableRow key={row.planet.id} gameId={gameId} row={row} />
      ))}
    </tbody>
  )
}

function formatObservationAge({ planet, age }: PlanetRow): string {
  if (planet.state === ObservationState.VISIBLE) {
    return ""
  }
  if (age === undefined) {
    return "—"
  }
  return `${age} ${age === 1 ? "turn" : "turns"}`
}

function PlanetTableRow({ gameId, row }: { gameId: GameId; row: PlanetRow }): ReactElement {
  const { owner, planet, areaLabel } = row
  const unknown = planet.state === ObservationState.UNKNOWN
  const dimmed = planet.state !== ObservationState.VISIBLE

  return (
    <tr className={cn("border-t border-border/50 [&>td]:px-3 [&>td]:py-4", dimmed && "text-foreground/70")}>
      <td className="font-medium">{unknown ? "Unknown" : planet.name}</td>
      <td>
        <span className="flex items-center gap-2">
          {owner.color !== undefined && <PlayerMarker color={owner.color} />}
          {owner.label}
        </span>
      </td>
      <td>
        <Link
          to="/games/$gameId/play/galaxy"
          params={{ gameId }}
          search={{ planetId: planet.id }}
          className={cn("font-medium text-sky-400 underline underline-offset-4 hover:text-sky-300", dimmed && "opacity-70")}
        >
          {planet.coordinates}
        </Link>
      </td>
      <td className="tabular-nums">{formatObservationAge(row)}</td>
      <td className="text-right tabular-nums">{areaLabel}</td>
      <td className="text-right tabular-nums">{unknown ? "Unknown" : planet.metalDensity}</td>
      <td className="text-right tabular-nums">{unknown ? "Unknown" : remainingDeposit(planet)}</td>
      <td className="text-right tabular-nums">{formatOutput(row.metalProduction, "metal")}</td>
      <td className="text-right tabular-nums">{formatOutput(row.income, "credits")}</td>
    </tr>
  )
}

function SortHeader({
  label,
  column,
  sort,
  align = "left",
  onSort,
}: {
  label: string
  column: SortColumn
  sort: PlanetSort
  align?: "left" | "right"
  onSort: (column: SortColumn) => void
}): ReactElement {
  const isActive = sort.column === column
  const SortIcon = isActive ? (sort.direction === "ascending" ? ArrowUp : ArrowDown) : ArrowUpDown

  return (
    <th
      scope="col"
      aria-sort={isActive ? sort.direction : "none"}
      className="whitespace-nowrap px-3 py-3 font-medium text-muted-foreground"
    >
      <button
        type="button"
        className={`flex w-full items-center gap-1.5 hover:text-foreground ${align === "right" ? "justify-end" : "justify-start"}`}
        onClick={() => {
          onSort(column)
        }}
      >
        {label}
        <SortIcon aria-hidden="true" className={`size-3.5 ${isActive ? "text-sky-400" : "opacity-50"}`} />
      </button>
    </th>
  )
}
