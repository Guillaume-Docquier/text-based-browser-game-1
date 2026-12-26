import type { BuildingView, PlanetView, GameDetailsPlayer, UnknownPlanetView } from "@api-types"
import { Assert, Sort } from "@guillaume-docquier/tools-ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { ObservationRules } from "shared/game-rules/observations/ObservationRules.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { planetOutput, type PlanetOutput } from "./planetOutput.ts"

export type OwnerValue = PlayerId | "unclaimed" | "unknown"
type Owner = Readonly<{ value: OwnerValue; label: string; color?: string }>
export type PlanetRow = Readonly<
  PlanetOutput & {
    planet: PlanetView
    owner: Owner
    age: number | undefined
    area: number
    areaLabel: string
  }
>
export type SortColumn =
  | "planet"
  | "owner"
  | "coordinates"
  | "age"
  | "metalDensity"
  | "metalDeposit"
  | "metalProduction"
  | "income"
  | "area"
export type PlanetSort = Readonly<{ column: SortColumn; direction: "ascending" | "descending" }>

const TEXT_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

export function ownerOptions(players: readonly GameDetailsPlayer[]): Owner[] {
  return [
    ...players.map(({ id, alias, color }) => ({ value: id, label: alias ?? `Player ${id}`, color: PLAYER_COLOR_HEX[color] })),
    { value: "unclaimed", label: "Unclaimed" },
    { value: "unknown", label: "Unknown" },
  ]
}

export function planetRows(
  planets: readonly PlanetView[],
  owners: readonly Owner[],
  turn: TurnNumber,
  buildings: readonly BuildingView[],
): PlanetRow[] {
  const byPlanet = Map.groupBy(buildings, (building) => building.planetId)
  const ownersByValue = new Map(owners.map((owner) => [owner.value, owner]))
  return planets.map((planet) => {
    const unknown = planet.state === ObservationState.UNKNOWN
    const owner = ownersByValue.get(unknown ? "unknown" : (planet.ownerPlayerId ?? "unclaimed"))
    Assert.isDefined(owner)
    const output = planetOutput(planet, byPlanet.get(planet.id) ?? [])
    if (unknown) {
      return { planet, owner, ...output, age: undefined, ...estimatedArea(planet) }
    }
    return {
      ...output,
      planet,
      owner,
      age: ObservationRules.age(planet.observedTurn, turn),
      area: planet.area,
      areaLabel: planet.area.toLocaleString(),
    }
  })
}

function estimatedArea({ areaMin, areaMax }: UnknownPlanetView): Pick<PlanetRow, "area" | "areaLabel"> {
  return { area: (areaMin + areaMax) / 2, areaLabel: `${areaMin}–${areaMax}` }
}

export function filterPlanetRows(
  rows: readonly PlanetRow[],
  search: string,
  owners: readonly OwnerValue[],
  visibility: readonly ObservationState[],
): PlanetRow[] {
  const query = search.trim().toLocaleLowerCase()
  return rows.filter(
    ({ planet, owner }) =>
      visibility.includes(planet.state) &&
      owners.includes(owner.value) &&
      (planet.coordinates.includes(query) ||
        (planet.state !== ObservationState.UNKNOWN && planet.name.toLocaleLowerCase().includes(query))),
  )
}

function compareOwners(first: Owner, second: Owner, sign: number): number {
  if (first.value === "unclaimed" || second.value === "unclaimed") {
    return Number(first.value === "unclaimed") - Number(second.value === "unclaimed")
  }
  return sign * TEXT_COLLATOR.compare(first.label, second.label)
}

function compareCoordinates(first: PlanetRow, second: PlanetRow): number {
  return TEXT_COLLATOR.compare(first.planet.coordinates, second.planet.coordinates)
}

function compareOutput(left: number | undefined, right: number | undefined, sign: number): number {
  if (left === undefined || right === undefined) {
    return Number(left === undefined) - Number(right === undefined)
  }
  return sign * (left - right)
}

function compareObservedValues(
  first: PlanetRow,
  second: PlanetRow,
  column: Exclude<SortColumn, "coordinates" | "area">,
  sign: number,
): number {
  const left = first.planet
  const right = second.planet
  if (left.state === ObservationState.UNKNOWN || right.state === ObservationState.UNKNOWN) {
    return Number(left.state === ObservationState.UNKNOWN) - Number(right.state === ObservationState.UNKNOWN)
  }
  switch (column) {
    case "owner":
      return compareOwners(first.owner, second.owner, sign)
    case "planet":
      return sign * TEXT_COLLATOR.compare(left.name, right.name)
    case "age":
      return sign * (right.observedTurn - left.observedTurn)
    case "income":
    case "metalProduction":
      return compareOutput(first[column], second[column], sign)
    default:
      return sign * (left[column] - right[column])
  }
}

export function sortPlanetRows(rows: readonly PlanetRow[], { column, direction }: PlanetSort): PlanetRow[] {
  const sign = direction === "ascending" ? 1 : -1
  function compare(first: PlanetRow, second: PlanetRow): number {
    if (column === "coordinates") {
      return sign * compareCoordinates(first, second)
    }
    if (column === "area") {
      return sign * (first.area - second.area)
    }
    return compareObservedValues(first, second, column, sign)
  }
  return rows.toSorted(Sort.compose(compare, compareCoordinates))
}
