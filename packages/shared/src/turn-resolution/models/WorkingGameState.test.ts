import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createGameStateStub } from "#shared/domain/games/GameState.stub.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { createMoveShipOrderStub, createTransferCargoOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { BodyRefType } from "#shared/domain/world/BodyRefType.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createResourceStub } from "#shared/domain/world/resources/Resource.stub.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { applyEffect } from "#shared/turn-resolution/effects/applyEffect.ts"
import { buildingToEffects } from "#shared/turn-resolution/effects/buildingToEffects.ts"
import { orderToExecutionPlan } from "#shared/turn-resolution/effects/orderToExecutionPlan.ts"
import { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { IndexedGameState } from "./IndexedGameState.ts"
import { WorkingGameState } from "./WorkingGameState.ts"

describe("WorkingGameState", () => {
  it("should isolate changes to nested ship navigation and inventory from the original game state", () => {
    // Arrange
    const origin = createPlanetStub()
    const destination = createPlanetStub()
    const ship = createShipStub({ navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: origin.id }) }) })
    const resource = createResourceStub({ location: InventoryRef.planet({ planetId: origin.id }) })
    const gameState = createGameStateStub({ planets: [origin, destination], ships: [ship], inventory: [resource] })
    const original = structuredClone(gameState)
    const workingGameState = WorkingGameState.fromGameState(gameState)
    const navigation = workingGameState.ships.get(ship.id)?.navigation
    Assert.isTrue(navigation?.type === NavigationStateType.STATIONED)
    Assert.isTrue(navigation.at.type === BodyRefType.PLANET)

    // Act
    navigation.at.planetId = destination.id
    workingGameState.inventory.transfer(resource.id, InventoryRef.planet({ planetId: destination.id }))

    // Assert
    expect(gameState).toStrictEqual(original)
    expect(WorkingGameState.toGameState(workingGameState, TurnNumber.next(gameState.turn))).toMatchObject({
      ships: [{ navigation: { at: { planetId: destination.id } } }],
      inventory: [{ location: InventoryRef.planet({ planetId: destination.id }) }],
    })
  })

  it("should keep transferred resource locations independent of the order and delta", () => {
    // Arrange
    const planet = createPlanetStub()
    const ship = createShipStub({ navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }) })
    const resource = createResourceStub({ location: InventoryRef.planet({ planetId: planet.id }) })
    const to = InventoryRef.ship({ shipId: ship.id })
    const order = createTransferCargoOrderStub({ from: resource.location, to, resourceIds: [resource.id] })
    const gameState = createGameStateStub({ planets: [planet], ships: [ship], inventory: [resource], orders: [order] })
    const working = WorkingGameState.fromGameState(gameState)
    const delta = GameStateDelta.create({ gameId: gameState.gameId, nextTurn: TurnNumber.next(gameState.turn) })
    const plan = orderToExecutionPlan(order, IndexedGameState.create(gameState))

    // Act
    for (const effect of plan.effects) {
      applyEffect(working, delta, effect)
    }

    // Assert
    const [moved] = working.inventory.contents(to)
    const change = delta.resources.get(resource.id)
    expect(moved?.location).toStrictEqual(to)
    expect(moved?.location).not.toBe(to)
    expect(change?.location).toStrictEqual(to)
    expect(change?.location).not.toBe(moved?.location)
    expect(change?.location).not.toBe(to)
  })

  it("should keep turn-start inventories separate while loading cargo and mining at a planet with the same ID as the ship", () => {
    // Arrange
    const player = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: player.id, metalDensity: 1 })
    const ship = createShipStub({
      id: planet.id,
      ownerPlayerId: player.id,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
    })
    const mine = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.MINE })
    const warehouse = InventoryRef.planet({ planetId: planet.id })
    const hold = InventoryRef.ship({ shipId: ship.id })
    const metal = createResourceStub({ location: warehouse })
    const retained = createResourceStub({ location: warehouse })
    const order = createTransferCargoOrderStub({ from: warehouse, to: hold, resourceIds: [metal.id], playerId: player.id })
    const gameState = createGameStateStub({
      players: [player],
      planets: [planet],
      ships: [ship],
      buildings: [mine],
      inventory: [metal, retained],
      orders: [order],
    })
    const start = IndexedGameState.create(gameState)
    const working = WorkingGameState.fromGameState(gameState)
    const delta = GameStateDelta.create({ gameId: gameState.gameId, nextTurn: TurnNumber.next(gameState.turn) })
    const plan = orderToExecutionPlan(order, start)

    // Act
    for (const effect of [...plan.effects, ...buildingToEffects(mine, planet)]) {
      applyEffect(working, delta, effect)
    }

    // Assert
    const loaded = { ...metal, location: hold }
    expect(start.inventory.contents(warehouse)).toStrictEqual([metal, retained])
    expect(start.inventory.contents(hold)).toStrictEqual([])
    expect(working.inventory.contents(warehouse)).toStrictEqual([retained, delta.newResources[0]])
    expect(working.inventory.contents(hold)).toStrictEqual([loaded])
    expect(WorkingGameState.toGameState(working, delta.nextTurn).inventory).toStrictEqual([loaded, retained, delta.newResources[0]])
  })

  it("should start the next turn without retaining orders or references to their destinations", () => {
    // Arrange
    const player = createPlayerStub()
    const origin = createPlanetStub({ x: 0, y: 0 })
    const destination = createPlanetStub({ x: 1, y: 0 })
    const ship = createShipStub({
      ownerPlayerId: player.id,
      navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: origin.id }) }),
    })
    const order = createMoveShipOrderStub({
      playerId: player.id,
      shipId: ship.id,
      destination: BodyRef.planet({ planetId: destination.id }),
    })
    const gameState = createGameStateStub({ players: [player], planets: [origin, destination], ships: [ship], orders: [order] })
    const workingGameState = WorkingGameState.fromGameState(gameState)
    const nextTurn = TurnNumber.next(gameState.turn)
    const delta = GameStateDelta.create({ gameId: gameState.gameId, nextTurn })
    const plan = orderToExecutionPlan(order, IndexedGameState.create(gameState))

    // Act
    for (const effect of plan.effects) {
      applyEffect(workingGameState, delta, effect)
    }
    const nextGameState = WorkingGameState.toGameState(workingGameState, nextTurn)

    // Assert
    expect(nextGameState).toMatchObject({ turn: 2, orders: [] })
    const navigation = nextGameState.ships[0]?.navigation
    Assert.isTrue(navigation?.type === NavigationStateType.STATIONED)
    expect(navigation.at).toStrictEqual(order.destination)
    expect(navigation.at).not.toBe(order.destination)
  })
})
