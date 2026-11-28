import { Assert, branded, Range, type Rng } from "@guillaume-docquier/tools-ts"
import { addCredits } from "#shared/domain/games/credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { type Building, BuildingType, TRADE_CENTER_INCOME } from "#shared/domain/world/buildings/Building.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { canReleaseItems } from "#shared/domain/world/ReleaseOrder.ts"
import { canClaimPlanet } from "#shared/domain/world/ships/ClaimOrder.ts"
import { SHIP_ID_PREFIX, type Ship, type ShipId } from "#shared/domain/world/ships/Ship.ts"
import { tripPosition, type BodyRef, type Trip } from "#shared/domain/world/ships/travel.ts"
import { canUnload } from "#shared/domain/world/ships/UnloadOrder.ts"
import { inSurveyRange } from "#shared/domain/world/vision.ts"
import type { TurnState } from "#shared/turn-resolution/TurnState.ts"
import { extractMetal } from "./extractMetal.ts"
import { refineMetals } from "./refineMetals.ts"
import { resolveLoads } from "./resolveLoads.ts"

export type TurnResolution = {
  readonly haulLegs: ReadonlyArray<{ itemId: ItemId; playerId: PlayerId; distance: number }>
  readonly alloys: ReturnType<typeof refineMetals>
  readonly unloads: TurnState["unloadOrders"]
  readonly loadedItems: ReturnType<typeof resolveLoads>
  readonly releasedItemIds: readonly ItemId[]
  readonly metalBatches: ReturnType<typeof extractMetal>
  readonly claimedPlanets: ReadonlyArray<{ planetId: PlanetId; playerId: PlayerId; shipId: ShipId }>
  readonly shipsToLaunch: ReadonlyArray<Pick<Ship, "id" | "ownerPlayerId" | "type" | "planetId">>
  readonly surveyedPlanets: ReadonlyMap<PlayerId, ReadonlySet<PlanetId>>
  readonly creditChanges: ReadonlyMap<PlayerId, string>
  readonly shipUpdates: ReadonlyArray<{ shipId: ShipId; station: BodyRef | null; trip: Trip | null; segmentDistance: number }>
  readonly buildingsToPlace: ReadonlyArray<Pick<Building, "planetId" | "site" | "type">>
}

function resolveClaims(state: TurnState, rng: Rng): TurnResolution["claimedPlanets"] {
  const planets = new Map(state.planets.map((p) => [p.id, p]))
  const moving = new Set(state.shipMoves.map((m) => m.shipId))
  const valid = state.claims.filter(({ ship, playerId, planetId, shipId }) => {
    const planet = planets.get(planetId)
    return planet !== undefined && canClaimPlanet(ship, planet, playerId) && !moving.has(shipId)
  })
  const groups = Map.groupBy(valid, (c) => c.planetId)
  return Array.from(groups.keys())
    .sort()
    .map((planetId) => {
      const contenders = groups.get(planetId)
      Assert.isDefined(contenders)
      const ordered = contenders.toSorted((a, b) => a.playerId.localeCompare(b.playerId))
      const winner = ordered.length === 1 ? ordered[0] : ordered[rng.int(Range.integer({ min: 0, max: ordered.length - 1 }))]
      Assert.isDefined(winner)
      return { planetId, playerId: winner.playerId, shipId: winner.shipId }
    })
}

export function resolveTurn(state: TurnState, rng: Rng): TurnResolution {
  const owners = new Map<string, PlayerId | null>(state.planets.map((planet) => [planet.id, planet.ownerPlayerId]))
  const creditChanges = new Map<PlayerId, string>()
  for (const building of state.buildings) {
    const owner = owners.get(building.planetId) ?? null
    if (building.type === BuildingType.TRADE_CENTER && owner !== null) {
      creditChanges.set(owner, addCredits(creditChanges.get(owner) ?? 0, TRADE_CENTER_INCOME))
    }
  }
  const buildingsToPlace: Array<Pick<Building, "planetId" | "type" | "site">> = state.constructionOrders.map(
    ({ playerId, planetId, type, site, cost }) => {
      creditChanges.set(playerId, addCredits(creditChanges.get(playerId) ?? 0, -cost))
      return { planetId, type, site }
    },
  )
  const shipsToLaunch = state.players
    .map((player) => player.id)
    .toSorted()
    .flatMap((ownerPlayerId, seat) =>
      state.shipbuildOrders
        .filter((order) => order.playerId === ownerPlayerId)
        .toSorted((a, b) => a.yardId.localeCompare(b.yardId))
        .map(({ type, planetId, cost }, index) => {
          creditChanges.set(ownerPlayerId, addCredits(creditChanges.get(ownerPlayerId) ?? 0, -cost))
          return { id: branded<ShipId>(`${SHIP_ID_PREFIX[type]}-${seat + 1}-${state.turn}-${index + 1}`), ownerPlayerId, type, planetId }
        }),
    )
  const surveyedPlanets = new Map<PlayerId, Set<PlanetId>>()
  const haulLegs: Array<{ itemId: ItemId; playerId: PlayerId; distance: number }> = []
  const shipUpdates = state.shipMoves.map(({ shipId, playerId, route, completedTurns, cargoIds }) => {
    if (completedTurns === 0) {
      creditChanges.set(playerId, addCredits(creditChanges.get(playerId) ?? 0, -route.cost))
    }
    const next = completedTurns + 1
    const arrived = next >= route.turns
    const start = completedTurns === 0 ? route.origin : tripPosition({ route, completedTurns })
    const end = arrived ? route.destination : tripPosition({ route, completedTurns: next })
    const surveyed = surveyedPlanets.get(playerId) ?? new Set<PlanetId>()
    for (const planet of state.planets) {
      if (inSurveyRange(planet, start, end)) {
        surveyed.add(planet.id)
      }
    }
    surveyedPlanets.set(playerId, surveyed)
    const segmentDistance = Math.hypot(end.x - start.x, end.y - start.y)
    if (segmentDistance > 0) {
      for (const itemId of cargoIds) {
        haulLegs.push({ itemId, playerId, distance: segmentDistance })
      }
    }
    return {
      shipId,
      station: arrived ? { kind: route.destination.kind, id: route.destination.id } : null,
      trip: arrived ? null : { route, completedTurns: next },
      segmentDistance,
    }
  })
  const claimedPlanets = resolveClaims(state, rng)
  for (const { planetId } of claimedPlanets) {
    buildingsToPlace.push({ planetId, type: BuildingType.COMMAND_CENTER, site: 0 })
  }
  const releaseItems = new Map(state.releaseItems.map((item) => [item.id, item]))
  const releasedItemIds = state.releaseOrders
    .filter((order) => canReleaseItems(order, owners.get(order.planetId), state.turn, releaseItems, new Set()))
    .flatMap((order) => order.itemIds)
    .sort()
  const unloadShips = new Map(state.unloadShips.map((ship) => [ship.id, ship]))
  const busyShips = new Set([...state.loadOrders, ...state.shipMoves, ...state.claims].map((action) => action.shipId))
  const unloads = state.unloadOrders.filter((order) => {
    const ship = unloadShips.get(order.shipId)
    return !busyShips.has(order.shipId) && canUnload(order, order.playerId, ship, owners.get(order.destination.id))
  })
  return {
    haulLegs,
    alloys: refineMetals(state),
    unloads,
    loadedItems: resolveLoads(state, rng),
    releasedItemIds,
    metalBatches: extractMetal(state),
    claimedPlanets,
    shipsToLaunch,
    creditChanges,
    buildingsToPlace,
    shipUpdates,
    surveyedPlanets,
  }
}
