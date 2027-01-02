import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createBuildStructureDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createBuildStructureOrderStub, createClaimPlanetOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import {
  type BuildStructureOrderSubmissionContext,
  BuildStructureOrderSubmissionError,
  finalizeBuildStructureOrderSubmission,
} from "./finalizeBuildStructureOrderSubmission.ts"

function createBuildScenario(
  credits = 100,
): BuildStructureOrderSubmissionContext & { draft: ReturnType<typeof createBuildStructureDraftOrderStub> } {
  const player = createPlayerStub({ credits })
  const planet = createPlanetStub({ ownerPlayerId: player.id, area: 9 })
  const commandCenter = createBuildingStub({ planetId: planet.id, area: 1, type: BuildingType.COMMAND_CENTER })
  const draft = createBuildStructureDraftOrderStub({
    playerId: player.id,
    planetId: planet.id,
    area: 9,
    buildingType: BuildingType.MINE,
  })
  return { draft, player, planet, planetBuildings: [commandCenter], committedOrders: [] }
}

describe("finalizeBuildStructureOrderSubmission", () => {
  it("should assign an order ID and the current price to a valid draft", () => {
    // Arrange
    const context = createBuildScenario(7)

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, context)

    // Assert
    expect(result).toStrictEqual(Result.Success({ ...context.draft, cost: Credits.create(7), id: expect.any(String) }))
  })

  it("should check the current price against the credits left after stored commitments", () => {
    // Arrange
    const context = createBuildScenario(21)
    const committedOrders = [
      createBuildStructureOrderStub({ playerId: context.player.id, buildingType: BuildingType.TRADE_CENTER, cost: 7 }),
      createBuildStructureOrderStub({ playerId: context.player.id, buildingType: BuildingType.TRADE_CENTER, cost: 8 }),
    ]

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, { ...context, committedOrders })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CREDITS))
  })

  it("should allow a second build when two completed Command Centers provide capacity", () => {
    // Arrange
    const context = createBuildScenario(14)
    const secondCenter = createBuildingStub({ planetId: context.planet.id, area: 2, type: BuildingType.COMMAND_CENTER })
    const committed = createBuildStructureOrderStub({ ...context.draft, area: 3, cost: 7 })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, {
      ...context,
      planetBuildings: [...context.planetBuildings, secondCenter],
      committedOrders: [committed],
    })

    // Assert
    expect(result).toStrictEqual(Result.Success({ ...context.draft, cost: Credits.create(7), id: expect.any(String) }))
  })

  it("should accept the last area with exactly enough credits after commitments on other planets", () => {
    // Arrange
    const context = createBuildScenario(12)
    const otherBuild = createBuildStructureOrderStub({
      playerId: context.player.id,
      area: 9,
      buildingType: BuildingType.TRADE_CENTER,
      cost: 5,
    })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, { ...context, committedOrders: [otherBuild] })

    // Assert
    expect(result).toStrictEqual(Result.Success({ ...context.draft, cost: Credits.create(7), id: expect.any(String) }))
  })

  it("should reject a build that exceeds the remaining credits by one", () => {
    // Arrange
    const context = createBuildScenario(11)
    const otherBuild = createBuildStructureOrderStub({ playerId: context.player.id, buildingType: BuildingType.TRADE_CENTER, cost: 5 })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, { ...context, committedOrders: [otherBuild] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CREDITS))
  })

  it("should reserve the stored cost of other order types without consuming construction capacity", () => {
    // Arrange
    const context = createBuildScenario(12)
    const claim = createClaimPlanetOrderStub({ playerId: context.player.id, cost: 6 })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, { ...context, committedOrders: [claim] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CREDITS))
  })

  it("should reject a build on an unowned planet", () => {
    // Arrange
    const context = createBuildScenario()
    const planet = { ...context.planet, ownerPlayerId: null }

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, { ...context, planet })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.PLANET_NOT_OWNED))
  })

  it("should reject an area beyond the planet's surface", () => {
    // Arrange
    const context = createBuildScenario()
    const draft = createBuildStructureDraftOrderStub({ ...context.draft, area: 10 })

    // Act
    const result = finalizeBuildStructureOrderSubmission(draft, context)

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.AREA_DOES_NOT_EXIST))
  })

  it("should reject a reserved area even when the planet has capacity for another build", () => {
    // Arrange
    const context = createBuildScenario()
    const secondCenter = createBuildingStub({ planetId: context.planet.id, area: 2, type: BuildingType.COMMAND_CENTER })
    const committed = createBuildStructureOrderStub({ playerId: context.player.id, planetId: context.planet.id, area: 9, cost: 9 })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, {
      ...context,
      planetBuildings: [...context.planetBuildings, secondCenter],
      committedOrders: [committed],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.AREA_ALREADY_IN_USE))
  })

  it("should only count capacity from completed buildings on the target planet", () => {
    // Arrange
    const context = createBuildScenario()
    const pendingCenter = createBuildStructureOrderStub({
      playerId: context.player.id,
      planetId: context.planet.id,
      area: 2,
      buildingType: BuildingType.COMMAND_CENTER,
      cost: 9,
    })
    const otherCenter = createBuildingStub({ planetId: createPlanetStub().id, area: 1, type: BuildingType.COMMAND_CENTER })

    // Act
    const result = finalizeBuildStructureOrderSubmission(context.draft, {
      ...context,
      planetBuildings: [...context.planetBuildings, otherCenter],
      committedOrders: [pendingCenter],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildStructureOrderSubmissionError.INSUFFICIENT_CONSTRUCTION_CAPACITY))
  })
})
