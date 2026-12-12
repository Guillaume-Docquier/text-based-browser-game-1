import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import type { BuildStructureOrderDetails } from "#shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { BuildOrderError, validateBuildOrder } from "./buildOrderRules.ts"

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
})

function expectedBuildResult(
  order: BuildStructureOrderDetails,
  error: BuildOrderError | undefined,
): Result<BuildStructureOrderDetails, BuildOrderError> {
  return error === undefined ? Result.Success(order) : Result.Failure(error)
}
