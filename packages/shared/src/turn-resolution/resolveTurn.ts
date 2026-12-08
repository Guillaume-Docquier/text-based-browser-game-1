import { Assert, branded, type Rng } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BuildingIdSchema, type Building, type BuildingId } from "#shared/domain/world/buildings/Building.ts"
import type { Item } from "#shared/domain/world/Item.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { SHIP_ID_PREFIX, type Ship, type ShipId } from "#shared/domain/world/ships/Ship.ts"
import { BUILDING_DEFINITIONS, grantsAction, type BuildingDefinitions } from "#shared/game-rules/buildingDefinitions.ts"
import { addCredits } from "#shared/game-rules/credits.ts"
import { swarmProgress } from "#shared/game-rules/dysonSwarm.ts"
import { endingAfterTurn, type MatchOutcome } from "#shared/game-rules/endingAfterTurn.ts"
import type { InventoryEffect } from "#shared/game-rules/inventoryEffects.ts"
import type { OrderEffect } from "#shared/game-rules/orderRules.ts"
import { planetIncome } from "#shared/game-rules/planetIncome.ts"
import type { TravelSegment } from "#shared/game-rules/travel.ts"
import { advanceShips, type ShipMovement } from "./advanceShips.ts"
import { extractMetal } from "./extractMetal.ts"
import { resolveOrders } from "./resolveOrders.ts"
import type { TurnState } from "./TurnState.ts"

type Launch = Extract<OrderEffect, { type: "launchShip" }>
type Settlement = { planetId: PlanetId; playerId: PlayerId }

export type TurnResolution = ShipMovement & {
  readonly inventoryEffects: readonly InventoryEffect[]
  readonly metalBatches: ReturnType<typeof extractMetal>
  readonly settledPlanets: readonly Settlement[]
  readonly consumedShips: ReadonlyArray<Settlement & { shipId: ShipId }>
  readonly shipsToLaunch: ReadonlyArray<Pick<Ship, "id" | "ownerPlayerId" | "type" | "planetId">>
  readonly creditChanges: ReadonlyMap<PlayerId, string>
  readonly buildingsToPlace: readonly Building[]
  readonly outcome: MatchOutcome | null
}

function matchOutcome(state: TurnState, effects: readonly InventoryEffect[]): MatchOutcome | null {
  const items = new Map(state.items.map((item) => [item.id, item]))
  const delivered: Array<Pick<Item, "type" | "delivery">> = state.items.filter(
    (item) => item.location.kind === "sun" && item.delivery !== undefined && item.delivery.turn <= state.turn,
  )
  for (const effect of effects) {
    if (effect.type !== "transferItem" || effect.delivery === undefined) {
      continue
    }
    const item = items.get(effect.itemId)
    Assert.isDefined(item)
    delivered.push({ type: item.type, delivery: effect.delivery })
  }
  return endingAfterTurn(state.turn, swarmProgress(delivered), state.swarmTarget)
}

function launchShips(
  state: TurnState,
  owners: ReadonlyMap<PlanetId, PlayerId | null>,
  launches: ReadonlyMap<BuildingId, Launch>,
  definitions: BuildingDefinitions,
): TurnResolution["shipsToLaunch"] {
  const ships: Array<TurnResolution["shipsToLaunch"][number]> = []
  const yardsByOwner = Map.groupBy(
    state.buildings.filter((building) => grantsAction(building, "shipbuilding", definitions)),
    (yard) => owners.get(yard.planetId),
  )
  const seats = state.players.map((player) => player.id).toSorted()
  for (const [seat, owner] of seats.entries()) {
    const yards = (yardsByOwner.get(owner) ?? []).toSorted((a, b) => a.id.localeCompare(b.id))
    for (const [index, yard] of yards.entries()) {
      const launch = launches.get(yard.id)
      if (launch === undefined) {
        continue
      }
      ships.push({
        id: branded<ShipId>(`${SHIP_ID_PREFIX[launch.shipType]}-${seat + 1}-${state.turn}-${index + 1}`),
        ownerPlayerId: launch.playerId,
        type: launch.shipType,
        planetId: launch.planetId,
      })
    }
  }
  return ships
}

export function resolveTurn(state: TurnState, rng: Rng, definitions = BUILDING_DEFINITIONS): TurnResolution {
  const owners = new Map(state.planets.map((planet) => [planet.id, planet.ownerPlayerId]))
  const creditChanges = new Map<PlayerId, string>()
  const buildingsByPlanet = Map.groupBy(state.buildings, (building) => building.planetId)
  for (const planet of state.planets) {
    const owner = planet.ownerPlayerId
    const income = planetIncome(planet, buildingsByPlanet.get(planet.id) ?? [], definitions)
    if (owner !== null && income !== "0") {
      creditChanges.set(owner, addCredits(creditChanges.get(owner) ?? 0, income))
    }
  }

  const buildingsToPlace: Building[] = []
  const launches = new Map<BuildingId, Launch>()
  const departures = new Map<ShipId, TravelSegment>()
  const settledPlanets: Settlement[] = []
  const consumedShips: Array<Settlement & { shipId: ShipId }> = []
  const inventoryEffects: InventoryEffect[] = []

  for (const { orderId, playerId, effect } of resolveOrders(state, rng, definitions)) {
    switch (effect.type) {
      case "chargeCredits":
        creditChanges.set(effect.playerId, addCredits(creditChanges.get(effect.playerId) ?? 0, -effect.amount))
        break
      case "depart":
        departures.set(effect.shipId, effect.segment)
        break
      case "placeBuilding":
        buildingsToPlace.push({
          id: BuildingIdSchema.parse(orderId),
          type: effect.buildingType,
          planetId: effect.planetId,
          site: effect.site,
        })
        break
      case "launchShip":
        launches.set(effect.buildingId, effect)
        break
      case "settlePlanet":
        settledPlanets.push({ planetId: effect.planetId, playerId: effect.playerId })
        break
      case "consumeShip":
        consumedShips.push({ planetId: effect.claim.planetId, shipId: effect.shipId, playerId })
        break
      case "transferItem":
      case "refineItems":
        inventoryEffects.push(effect)
        break
      default:
        Assert.isExhausted(effect)
    }
  }

  return {
    ...advanceShips(state, departures),
    metalBatches: extractMetal(state, definitions),
    buildingsToPlace,
    settledPlanets,
    consumedShips,
    inventoryEffects,
    shipsToLaunch: launchShips(state, owners, launches, definitions),
    creditChanges,
    outcome: matchOutcome(state, inventoryEffects),
  }
}
