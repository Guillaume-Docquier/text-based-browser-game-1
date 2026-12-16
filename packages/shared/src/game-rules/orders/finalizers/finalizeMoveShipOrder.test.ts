import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createMoveShipDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createBuildStructureOrderStub, createClaimPlanetOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { estimateTrip } from "../../ships/shipTravel.ts"
import { finalizeMoveShipOrder, MoveShipOrderValidationError } from "./finalizeMoveShipOrder.ts"

describe("finalizeMoveShipOrder", () => {
  it.each([
    { x: 0.0001, cost: 1, turns: 1 },
    { x: 2.4, cost: 12, turns: 2 },
    { x: 2.5, cost: 13, turns: 2 },
    { x: 4, cost: 20, turns: 2 },
    { x: 4.1, cost: 21, turns: 3 },
    { x: 99.00001, cost: 496, turns: 50 },
  ])("should accept the exact cost after construction for $x LY", ({ x, cost, turns }) => {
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
    const preview = estimateTrip(ship, destination)
    const accepted = finalizeMoveShipOrder(draft, { ...context, credits: Credits.create(cost + 7) })
    const rejected = finalizeMoveShipOrder(draft, { ...context, credits: Credits.create(cost + 6) })
    // Assert
    expect(preview).toStrictEqual({ distance: x, cost, turns })
    expect(accepted).toStrictEqual(Result.Success({ ...draft, id: expect.any(String), cost }))
    expect(rejected).toStrictEqual(Result.Failure(MoveShipOrderValidationError.INSUFFICIENT_CREDITS))
  })

  it("should reserve a ship for any committed ship action", () => {
    // Arrange
    const ship = createShipStub()
    const draft = createMoveShipDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })
    const claim = createClaimPlanetOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })
    // Act
    const result = finalizeMoveShipOrder(draft, {
      ship,
      destination: createPlanetStub({ x: 1 }),
      committedOrders: [claim],
      credits: Credits.create(100),
    })
    // Assert
    expect(result).toStrictEqual(Result.Failure(MoveShipOrderValidationError.SHIP_ALREADY_ORDERED))
  })
})
