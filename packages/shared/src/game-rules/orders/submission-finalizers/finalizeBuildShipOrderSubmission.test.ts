import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createBuildShipDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createBuildShipOrderStub, createBuildStructureOrderStub, createMoveShipOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { BuildShipOrderSubmissionError, finalizeBuildShipOrderSubmission } from "./finalizeBuildShipOrderSubmission.ts"

describe("finalizeBuildShipOrderSubmission", () => {
  it("should reject a Shipyard on an unowned planet", () => {
    // Arrange
    const draft = createBuildShipDraftOrderStub()

    // Act
    const result = finalizeBuildShipOrderSubmission(draft, {
      buildingType: BuildingType.SHIPYARD,
      ownerPlayerId: null,
      credits: Credits.create(100),
      committedOrders: [],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildShipOrderSubmissionError.PLANET_NOT_OWNED))
  })

  it("should reject a building without the Build Ship ability", () => {
    // Arrange
    const draft = createBuildShipDraftOrderStub()

    // Act
    const result = finalizeBuildShipOrderSubmission(draft, {
      buildingType: BuildingType.TRADE_CENTER,
      ownerPlayerId: draft.playerId,
      credits: Credits.create(100),
      committedOrders: [],
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure(BuildShipOrderSubmissionError.CANNOT_BUILD_SHIPS))
  })

  it("should reserve only the Shipyard that received the order", () => {
    // Arrange
    const draft = createBuildShipDraftOrderStub({ shipType: ShipType.SCOUT })
    const other = createBuildShipDraftOrderStub({ playerId: draft.playerId, shipType: ShipType.SCOUT })
    const context = {
      buildingType: BuildingType.SHIPYARD,
      ownerPlayerId: draft.playerId,
      credits: Credits.create(60),
      committedOrders: [createBuildShipOrderStub({ ...draft, shipType: ShipType.COLONY, cost: 50 })],
    }

    // Act
    const busy = finalizeBuildShipOrderSubmission(draft, context)
    const free = finalizeBuildShipOrderSubmission(other, context)

    // Assert
    expect(busy).toStrictEqual(Result.Failure(BuildShipOrderSubmissionError.SHIPYARD_ALREADY_ORDERED))
    expect(free).toStrictEqual(Result.Success({ ...other, cost: Credits.create(10), id: expect.any(String) }))
  })

  it.each([
    [ShipType.SCOUT, 10],
    [ShipType.TRANSPORT, 20],
    [ShipType.COLONY, 50],
  ] as const)("should require exactly the available cost of a %s after other orders", (shipType, price) => {
    // Arrange
    const draft = createBuildShipDraftOrderStub({ shipType })
    const context = {
      buildingType: BuildingType.SHIPYARD,
      ownerPlayerId: draft.playerId,
      committedOrders: [
        createBuildStructureOrderStub({ playerId: draft.playerId, buildingType: BuildingType.MINE, cost: 7 }),
        createMoveShipOrderStub({ playerId: draft.playerId, cost: 3 }),
      ],
    }

    // Act
    const short = finalizeBuildShipOrderSubmission(draft, { ...context, credits: Credits.create(price + 9) })
    const exact = finalizeBuildShipOrderSubmission(draft, { ...context, credits: Credits.create(price + 10) })

    // Assert
    expect(short).toStrictEqual(Result.Failure(BuildShipOrderSubmissionError.INSUFFICIENT_CREDITS))
    expect(exact).toStrictEqual(Result.Success({ ...draft, cost: Credits.create(price), id: expect.any(String) }))
  })
})
