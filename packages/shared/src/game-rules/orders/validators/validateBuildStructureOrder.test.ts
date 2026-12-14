import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createBuildStructureOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { type BuildStructureOrderValidationContext, validateBuildStructureOrder } from "./validateBuildStructureOrder.ts"

function createBuildScenario(
  credits = 100,
): BuildStructureOrderValidationContext & { order: ReturnType<typeof createBuildStructureOrderStub> } {
  const player = createPlayerStub({ credits })
  const planet = createPlanetStub({ ownerPlayerId: player.id, area: 9 })
  const commandCenter = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })
  const order = createBuildStructureOrderStub({ playerId: player.id, planetId: planet.id, area: 9, buildingType: BuildingType.MINE })
  return { order, player, planet, planetBuildings: [commandCenter], committedOrders: [] }
}

describe("validateBuildStructureOrder", () => {
  it("should accept the last area with exactly enough credits after commitments on other planets", () => {
    // Arrange
    const context = createBuildScenario(12)
    const otherBuild = createBuildStructureOrderStub({ playerId: context.player.id, area: 9, buildingType: BuildingType.TRADE_CENTER })

    // Act
    const result = validateBuildStructureOrder(context.order, { ...context, committedOrders: [otherBuild] })

    // Assert
    expect(result).toStrictEqual(Result.Success(context.order))
  })

  it("should reject a build that exceeds the remaining credits by one", () => {
    // Arrange
    const context = createBuildScenario(11)
    const otherBuild = createBuildStructureOrderStub({ playerId: context.player.id, buildingType: BuildingType.TRADE_CENTER })

    // Act
    const result = validateBuildStructureOrder(context.order, { ...context, committedOrders: [otherBuild] })

    // Assert
    expect(result).toStrictEqual(Result.Failure("You do not have enough available credits."))
  })

  it("should only reserve credits and areas for this player's orders in the same game and turn", () => {
    // Arrange
    const context = createBuildScenario(7)
    const committedOrders = [
      createBuildStructureOrderStub({ ...context.order, gameId: 2 }),
      createBuildStructureOrderStub({ ...context.order, turn: 2 }),
      createBuildStructureOrderStub({ ...context.order, playerId: createPlayerStub().id }),
    ]

    // Act
    const result = validateBuildStructureOrder(context.order, { ...context, committedOrders })

    // Assert
    expect(result).toStrictEqual(Result.Success(context.order))
  })

  it("should reject a build on an unowned planet", () => {
    // Arrange
    const context = createBuildScenario()
    const planet = { ...context.planet, ownerPlayerId: null }

    // Act
    const result = validateBuildStructureOrder(context.order, { ...context, planet })

    // Assert
    expect(result).toStrictEqual(Result.Failure("You do not own this planet."))
  })

  it("should reject an area beyond the planet's surface", () => {
    // Arrange
    const context = createBuildScenario()
    const order = createBuildStructureOrderStub({ ...context.order, area: 10 })

    // Act
    const result = validateBuildStructureOrder(order, context)

    // Assert
    expect(result).toStrictEqual(Result.Failure("This area does not exist on the planet."))
  })

  it("should reject a reserved area even when the planet has capacity for another build", () => {
    // Arrange
    const context = createBuildScenario()
    const secondCenter = createBuildingStub({ planetId: context.planet.id, area: 2, type: BuildingType.COMMAND_CENTER })
    const committed = createBuildStructureOrderStub({ playerId: context.player.id, planetId: context.planet.id, area: 9 })

    // Act
    const result = validateBuildStructureOrder(context.order, {
      ...context,
      planetBuildings: [...context.planetBuildings, secondCenter],
      committedOrders: [committed],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure("This area is already occupied or reserved."))
  })

  it("should only count capacity from completed buildings on the target planet", () => {
    // Arrange
    const context = createBuildScenario()
    const pendingCenter = createBuildStructureOrderStub({
      playerId: context.player.id,
      planetId: context.planet.id,
      area: 2,
      buildingType: BuildingType.COMMAND_CENTER,
    })
    const otherCenter = createBuildingStub({ planetId: createPlanetStub().id, area: 1, type: BuildingType.COMMAND_CENTER })

    // Act
    const result = validateBuildStructureOrder(context.order, {
      ...context,
      planetBuildings: [...context.planetBuildings, otherCenter],
      committedOrders: [pendingCenter],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure("This planet has no construction capacity left."))
  })
})
