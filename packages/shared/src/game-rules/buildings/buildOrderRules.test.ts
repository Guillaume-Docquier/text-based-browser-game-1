import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { type BuildOrderContext, BuildOrderError, validateBuildOrder } from "./buildOrderRules.ts"

describe("validateBuildOrder", () => {
  it.each([
    { credits: 16, expectedError: BuildOrderError.INSUFFICIENT_CREDITS },
    { credits: 17, expectedError: undefined },
  ])("should reserve credits across planets before admitting another build with $credits credits", ({ credits, expectedError }) => {
    // Arrange
    const { id: playerId } = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: playerId, area: 9 })
    const otherPlanet = createPlanetStub({ ownerPlayerId: playerId, area: 9 })
    const order: BuildStructureOrderDetails = {
      type: OrderType.BUILD_STRUCTURE,
      planetId: planet.id,
      area: AreaNumber.create(2),
      buildingType: BuildingType.REFINERY,
    }
    const buildings = [{ area: AreaNumber.create(1), type: BuildingType.COMMAND_CENTER }]
    const orders = [{ ...order, planetId: otherPlanet.id, buildingType: BuildingType.TRADE_CENTER }]

    // Act
    const result = validateBuildOrder(order, { playerId, credits, planet, buildings, orders })

    // Assert
    expect(result).toStrictEqual(expectedBuildResult(order, expectedError))
  })

  it("should reject a construction order on another player's planet", () => {
    // Arrange
    const { order, context } = buildScenario()
    const opponent = createPlayerStub()
    const opponentPlanet = createPlanetStub({ id: order.planetId, ownerPlayerId: opponent.id, area: 9 })

    // Act
    const result = validateBuildOrder(order, { ...context, planet: opponentPlanet })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildOrderError.PLANET_NOT_OWNED))
  })

  it("should reject an order for a planet that does not exist", () => {
    // Arrange
    const { order, context } = buildScenario()

    // Act
    const result = validateBuildOrder(order, { ...context, planet: undefined })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildOrderError.PLANET_NOT_OWNED))
  })

  it.each([
    { area: 1, reason: "it has a building" },
    { area: 2, reason: "it has a committed order" },
    { area: 10, reason: "it is beyond the planet's surface" },
  ])("should reject an unavailable area when $reason", ({ area }) => {
    // Arrange
    const { order, context } = buildScenario()
    const reservedOrder = { ...order, area: AreaNumber.create(2) }

    // Act
    const result = validateBuildOrder({ ...order, area: AreaNumber.create(area) }, { ...context, orders: [reservedOrder] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildOrderError.AREA_NOT_AVAILABLE))
  })

  it("should reject construction on an empty area when all capacity is committed", () => {
    // Arrange
    const { order, context } = buildScenario()
    const reservedOrder = { ...order, area: AreaNumber.create(2) }

    // Act
    const result = validateBuildOrder(order, { ...context, orders: [reservedOrder] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildOrderError.NO_CONSTRUCTION_CAPACITY))
  })

  it("should permit a second order on a planet with capacity from two buildings", () => {
    // Arrange
    const { order, context } = buildScenario()
    const secondCommandCenter = { type: BuildingType.COMMAND_CENTER, area: AreaNumber.create(4) }
    const reservedOrder = { ...order, area: AreaNumber.create(2) }

    // Act
    const result = validateBuildOrder(order, {
      ...context,
      buildings: [...context.buildings, secondCommandCenter],
      orders: [reservedOrder],
    })

    // Assert
    expect(result).toStrictEqual(Result.Success(order))
  })
})

function buildScenario(): { order: BuildStructureOrderDetails; context: BuildOrderContext } {
  const { id: playerId } = createPlayerStub()
  const planet = createPlanetStub({ ownerPlayerId: playerId, area: 9 })
  return {
    order: { type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area: AreaNumber.create(3), buildingType: BuildingType.SHIPYARD },
    context: {
      playerId,
      planet,
      credits: 100,
      buildings: [{ type: BuildingType.COMMAND_CENTER, area: AreaNumber.create(1) }],
      orders: [],
    },
  }
}

function expectedBuildResult(
  order: BuildStructureOrderDetails,
  error: BuildOrderError | undefined,
): Result<BuildStructureOrderDetails, BuildOrderError> {
  return error === undefined ? Result.Success(order) : Result.Failure(error)
}
