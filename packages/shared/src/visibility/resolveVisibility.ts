import type { XY } from "@guillaume-docquier/tools-ts"
import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { PlanetName } from "#shared/domain/world/planets/PlanetName.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { Star } from "#shared/domain/world/stars/Star.ts"
import type { StarId } from "#shared/domain/world/stars/StarId.ts"
import { PlanetRules } from "#shared/game-rules/planets/PlanetRules.ts"
import { ShipRules } from "#shared/game-rules/ships/ShipRules.ts"

export type VisibilityInput = Readonly<{
  turn: TurnNumber
  playerIds: readonly PlayerId[]
  stars: readonly Star[]
  planets: readonly Planet[]
  buildings: readonly Building[]
  ships: readonly Ship[]
  movements: readonly ShipMovement[]
}>

export type ShipMovement = Readonly<{
  shipId: ShipId
  from: XY
  to: XY
}>

export type PlayerVisibility = Readonly<{
  playerId: PlayerId
  starObservations: readonly StarObservation[]
  planetObservations: readonly PlanetObservation[]
  visibleShipIds: readonly ShipId[]
}>

export type StarObservation = Readonly<{
  starId: StarId
  observedTurn: TurnNumber
  visibleAtObservation: boolean
  name: string
  preset: Star["preset"]
}>

export type PlanetObservation = Readonly<{
  planetId: PlanetId
  observedTurn: TurnNumber
  visibleAtObservation: boolean
  name: PlanetName
  preset: Planet["preset"]
  ownerPlayerId: PlayerId | null
  biome: PlanetBiome
  area: Planet["area"]
  metalProduction: Planet["metalProduction"]
  metalDeposit: Planet["metalDeposit"]
  buildings: readonly Building[]
}>

export const StarObservation = {
  create: (star: Star, observedTurn: TurnNumber, visibleAtObservation: boolean): StarObservation => ({
    starId: star.id,
    observedTurn,
    visibleAtObservation,
    name: star.name,
    preset: star.preset,
  }),
}

export const PlanetObservation = {
  create: (planet: Planet, buildings: readonly Building[], observedTurn: TurnNumber, visibleAtObservation: boolean): PlanetObservation => ({
    planetId: planet.id,
    observedTurn,
    visibleAtObservation,
    name: planet.name,
    preset: planet.preset,
    ownerPlayerId: planet.ownerPlayerId,
    biome: planet.biome,
    area: planet.area,
    metalProduction: planet.metalProduction,
    metalDeposit: planet.metalDeposit,
    buildings,
  }),
}

export function resolveVisibility(input: VisibilityInput): readonly PlayerVisibility[] {
  const buildings = Map.groupBy(input.buildings, (building) => building.planetId)

  return input.playerIds.map((playerId) => {
    const scans = playerScans(input, playerId)
    return {
      playerId,
      starObservations: observe(input.stars, scans, (star, visible) => StarObservation.create(star, input.turn, visible)),
      planetObservations: observe(input.planets, scans, (planet, visible) =>
        PlanetObservation.create(planet, buildings.get(planet.id) ?? [], input.turn, visible),
      ),
      visibleShipIds: input.ships.filter(scans.visible).map((ship) => ship.id),
    }
  })
}

type Scans = {
  visible: (point: XY) => boolean
  surveyed: (point: XY) => boolean
}

function scanSources<T extends XY>(entities: readonly T[], scanRange: (entity: T) => number): Array<{ center: T; range: number }> {
  const sources: Array<{ center: T; range: number }> = []
  for (const center of entities) {
    const range = scanRange(center)
    if (range > 0) {
      sources.push({ center, range })
    }
  }
  return sources
}

function playerScans(input: VisibilityInput, playerId: PlayerId): Scans {
  const planets = scanSources(input.planets, (planet) => PlanetRules.scanRange(playerId, planet))
  const ships = scanSources(input.ships, (ship) => ShipRules.scanRange(playerId, ship))
  const sources = [...planets, ...ships]
  const shipRanges = new Map(ships.map(({ center, range }) => [center.id, range]))
  const surveys = input.movements.flatMap((movement) => {
    const range = shipRanges.get(movement.shipId)
    return range === undefined ? [] : [{ movement, range }]
  })

  return {
    visible: (point) => sources.some(({ center, range }) => Math.hypot(point.x - center.x, point.y - center.y) <= range),
    surveyed: (point) => surveys.some(({ movement, range }) => distanceToSegment(point, movement) <= range),
  }
}

function observe<Body extends XY, Observation>(
  bodies: readonly Body[],
  scans: Scans,
  snapshot: (body: Body, visible: boolean) => Observation,
): Observation[] {
  const observations: Observation[] = []
  for (const body of bodies) {
    const visible = scans.visible(body)
    if (visible || scans.surveyed(body)) {
      observations.push(snapshot(body, visible))
    }
  }
  return observations
}

function distanceToSegment(point: XY, { from, to }: ShipMovement): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  const offsetX = point.x - from.x
  const offsetY = point.y - from.y
  const projection = offsetX * dx + offsetY * dy
  if (projection <= 0) {
    return Math.hypot(offsetX, offsetY)
  }
  if (projection >= lengthSquared) {
    return Math.hypot(point.x - to.x, point.y - to.y)
  }
  const crossProduct = dx * offsetY - dy * offsetX
  return Math.abs(crossProduct) / Math.sqrt(lengthSquared)
}
