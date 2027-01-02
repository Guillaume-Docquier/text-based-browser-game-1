import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createTransferCargoOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { TransferCargoOrderCancellationError, validateTransferCargoOrderCancellation } from "./validateTransferCargoOrderCancellation.ts"

describe("validateTransferCargoOrderCancellation", () => {
  it("should keep the other outgoing batch and require room for every returned item", () => {
    // Arrange
    const ship = createShipStub({ type: ShipType.TRANSPORT })
    const from = InventoryRef.ship({ shipId: ship.id })
    const batch = createTransferCargoOrderStub({
      from,
      playerId: ship.ownerPlayerId,
      resourceIds: [ResourceId.create(), ResourceId.create()],
    })
    const other = createTransferCargoOrderStub({ from, playerId: batch.playerId, to: batch.to })
    const first = createTransferCargoOrderStub({ from: batch.to, to: from, playerId: batch.playerId })
    const second = createTransferCargoOrderStub({ from: batch.to, to: from, playerId: batch.playerId })
    const context = { sourceShip: { ...ship, cargoCount: 4 }, committedOrders: [batch, other, first] }

    // Act
    const oneSlot = validateTransferCargoOrderCancellation(batch, { ...context, committedOrders: [...context.committedOrders, second] })
    const twoSlots = validateTransferCargoOrderCancellation(batch, context)

    // Assert
    expect(oneSlot).toStrictEqual(Result.Failure(TransferCargoOrderCancellationError.INSUFFICIENT_CARGO_SPACE))
    expect(twoSlots).toStrictEqual(Result.Success(undefined))
  })
})
