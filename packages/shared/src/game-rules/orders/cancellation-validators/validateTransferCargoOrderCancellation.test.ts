import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createTransferCargoOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { createResourceStub } from "#shared/domain/world/resources/Resource.stub.ts"
import { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { TransferCargoOrderCancellationError, validateTransferCargoOrderCancellation } from "./validateTransferCargoOrderCancellation.ts"

describe("validateTransferCargoOrderCancellation", () => {
  it("should keep the other outgoing batch and require room for every returned item", () => {
    // Arrange
    const from = InventoryRef.ship({ shipId: ShipId.create() })
    const inventory = Array.from({ length: 4 }, () => createResourceStub({ location: from }))
    const ids = inventory.map((item) => item.id)
    const batch = createTransferCargoOrderStub({ from, resourceIds: ids.slice(0, 2) })
    const other = createTransferCargoOrderStub({ from, playerId: batch.playerId, to: batch.to, resourceIds: ids.slice(2, 3) })
    const first = createTransferCargoOrderStub({ from: batch.to, to: from, playerId: batch.playerId })
    const second = createTransferCargoOrderStub({ from: batch.to, to: from, playerId: batch.playerId })
    const context = { sourceCapacity: 4, inventory, committedOrders: [batch, other, first] }

    // Act
    const oneSlot = validateTransferCargoOrderCancellation(batch, { ...context, committedOrders: [...context.committedOrders, second] })
    const twoSlots = validateTransferCargoOrderCancellation(batch, context)

    // Assert
    expect(oneSlot).toStrictEqual(Result.Failure(TransferCargoOrderCancellationError.INSUFFICIENT_CARGO_SPACE))
    expect(twoSlots).toStrictEqual(Result.Success(undefined))
  })
})
