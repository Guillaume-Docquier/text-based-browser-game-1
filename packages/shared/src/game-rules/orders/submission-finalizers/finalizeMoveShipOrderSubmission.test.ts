import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createMoveShipDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createBuildStructureOrderStub, createClaimPlanetOrderStub, createMoveShipOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { finalizeMoveShipOrderSubmission, MoveShipOrderSubmissionError } from "./finalizeMoveShipOrderSubmission.ts"

describe("finalizeMoveShipOrderSubmission", () => {
  it.each([
    { x: 0.0001, cost: 1 },
    { x: 2.4, cost: 12 },
    { x: 2.5, cost: 13 },
    { x: 4, cost: 20 },
    { x: 4.1, cost: 21 },
    { x: 99.00001, cost: 496 },
  ])("should accept the exact cost after construction for $x LY", ({ x, cost }) => {
    // Arrange
    const ship = createShipStub()
    const destination = createPlanetStub({ x })
    const draft = createMoveShipDraftOrderStub({
      shipId: ship.id,
      playerId: ship.ownerPlayerId,
      destination: BodyRef.planet({ planetId: destination.id }),
    })
    const context = { ship, destination, committedOrders: [createBuildStructureOrderStub({ cost: 7, playerId: draft.playerId })] }
    // Act
    const accepted = finalizeMoveShipOrderSubmission(draft, { ...context, credits: Credits.create(cost + 7) })
    const rejected = finalizeMoveShipOrderSubmission(draft, { ...context, credits: Credits.create(cost + 6) })
    // Assert
    expect(accepted).toStrictEqual(Result.Success({ ...draft, id: expect.any(String), cost }))
    expect(rejected).toStrictEqual(Result.Failure(MoveShipOrderSubmissionError.INSUFFICIENT_CREDITS))
  })

  it.each([
    ["move", createMoveShipOrderStub, MoveShipOrderSubmissionError.SHIP_IS_DEPARTING],
    ["claim", createClaimPlanetOrderStub, MoveShipOrderSubmissionError.SHIP_IS_CLAIMING_PLANET],
  ] as const)("should reject a ship with a committed %s", (_action, createOrder, expectedError) => {
    // Arrange
    const ship = createShipStub({ type: ShipType.COLONY })
    const destination = createPlanetStub({ x: 1 })
    const draft = createMoveShipDraftOrderStub({
      shipId: ship.id,
      playerId: ship.ownerPlayerId,
      destination: BodyRef.planet({ planetId: destination.id }),
    })
    const order = createOrder({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeMoveShipOrderSubmission(draft, {
      ship,
      destination,
      committedOrders: [order],
      credits: Credits.create(100),
    })

    // Assert
    expect(result).toStrictEqual(Result.Failure(expectedError))
  })
})
