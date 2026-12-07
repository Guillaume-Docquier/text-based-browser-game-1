import type { Galaxy, StarSystem } from "@api-types"
import { useMemo } from "react"
import type { OrderEffect } from "shared/domain/orders/orderRules.ts"
import type { ShipId } from "shared/domain/world/ships/Ship.ts"
import type { BodyRef } from "shared/domain/world/ships/travel.ts"
import { projectedEffects } from "../planPlayerView.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { CENTER, VIEWPORT_CENTER, type SystemLayout } from "./star-system/systemLayout.ts"

export type Point = { x: number; y: number }
export type Status = "Draft" | "Planned"
export type Departure = Extract<OrderEffect, { type: "depart" }> & {
  status: Status
  originSystem: StarSystem
  destinationSystem: StarSystem
}
export type MapOrders = {
  departures: Departure[]
  positions: Array<{ id: ShipId; point: Point; station: BodyRef | undefined; system: StarSystem | undefined }>
  claims: Array<{ planetId: string; player: string; status: Status }>
}

function bodySystems(galaxy: Galaxy): Record<BodyRef["kind"], Map<string, StarSystem>> {
  const stars = new Map<string, StarSystem>()
  const planets = new Map<string, StarSystem>()
  for (const system of galaxy.systems) {
    stars.set(system.star.id, system)
    for (const planet of system.planets) {
      planets.set(planet.id, system)
    }
  }
  return { star: stars, planet: planets }
}

export function useMapOrders(): MapOrders {
  const { gameDetails, playerView, planning } = usePlayGameContext()
  const systems = useMemo(() => bodySystems(playerView.galaxy), [playerView.galaxy])
  const departures: Departure[] = []
  const claims: MapOrders["claims"] = []
  for (const { effect, status } of projectedEffects(planning.turnPlan, planning.draft)) {
    if (effect.type === "depart") {
      const { origin, destination } = effect.route
      const originSystem = systems[origin.kind].get(origin.id)
      const destinationSystem = systems[destination.kind].get(destination.id)
      if (originSystem !== undefined && destinationSystem !== undefined) {
        departures.push({ ...effect, status, originSystem, destinationSystem })
      }
    } else if (effect.type === "settlePlanet" && effect.claim !== undefined) {
      const player = gameDetails.players.find((p) => p.id === effect.playerId)
      if (player !== undefined) {
        claims.push({ planetId: effect.planetId, status, player: player.alias })
      }
    }
  }

  const positions: MapOrders["positions"] = []
  for (const ship of playerView.ships) {
    const station: BodyRef | undefined =
      ship.planetId !== null ? { kind: "planet", id: ship.planetId } : ship.starId !== null ? { kind: "star", id: ship.starId } : undefined
    const system = station === undefined ? undefined : systems[station.kind].get(station.id)
    const point = ship.position ?? (station?.kind === "planet" ? system?.planets.find((p) => p.id === station.id) : system?.star)
    if (point !== undefined) {
      positions.push({ id: ship.id, point, station, system })
    }
  }
  return { departures, claims, positions }
}

export const LIGHT_YEAR_SIZE = 10
export function galaxyPoint(p: Point): Point {
  return { x: p.x * LIGHT_YEAR_SIZE, y: p.y * LIGHT_YEAR_SIZE }
}

export function stationPoint(layout: SystemLayout, body: BodyRef): Point | undefined {
  return body.kind === "planet" ? layout.planets.find((p) => p.id === body.id) : body.id === layout.star.id ? VIEWPORT_CENTER : undefined
}

export type RouteDrawing = {
  origin: Point
  destination: Point
  end: Point
  showOrigin: boolean
  showDestination: boolean
  showEnd: boolean
}
export function galaxyDeparture({ route, segment }: Departure): RouteDrawing {
  return {
    origin: galaxyPoint(route.origin),
    destination: galaxyPoint(route.destination),
    end: galaxyPoint(segment.end),
    showOrigin: true,
    showDestination: true,
    showEnd: true,
  }
}

export function systemDeparture(departure: Departure, layout: SystemLayout): RouteDrawing | undefined {
  const { route, segment } = departure
  const origin = stationPoint(layout, route.origin)
  const destination = stationPoint(layout, route.destination)
  if (origin !== undefined && destination !== undefined) {
    const fraction = route.distance === 0 ? 1 : segment.segmentDistance / route.distance
    return {
      origin,
      destination,
      end: { x: origin.x + (destination.x - origin.x) * fraction, y: origin.y + (destination.y - origin.y) * fraction },
      showOrigin: true,
      showDestination: true,
      showEnd: true,
    }
  }
  const anchor = origin ?? destination
  if (anchor === undefined) {
    return undefined
  }
  const localBody = origin !== undefined ? route.origin : route.destination
  function project(point: Point, local: Point): { point: Point; visible: boolean } {
    const dx = (point.x - localBody.x) * layout.scale
    const dy = (point.y - localBody.y) * layout.scale
    const edgeX = CENTER + Math.sign(dx) * layout.viewRadius
    const edgeY = CENTER + Math.sign(dy) * layout.viewRadius
    const fraction = Math.min(1, dx === 0 ? Infinity : (edgeX - local.x) / dx, dy === 0 ? Infinity : (edgeY - local.y) / dy)
    return { point: { x: local.x + dx * fraction, y: local.y + dy * fraction }, visible: fraction === 1 }
  }
  const end = project(segment.end, anchor)
  return {
    origin: origin ?? project(route.origin, anchor).point,
    destination: destination ?? project(route.destination, anchor).point,
    end: end.point,
    showOrigin: origin !== undefined,
    showDestination: destination !== undefined,
    showEnd: end.visible,
  }
}
