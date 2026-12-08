import { describe, expect, it } from "vitest"
import { OrderSchema, OrderSubmissionSchema } from "#shared/domain/orders/Order.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"

describe("order schemas", () => {
  it("should accept client fields on submission and require identity on a stored order", () => {
    // Arrange
    const submission = {
      gameId: 1,
      turn: 2,
      type: OrderType.BUILD_STRUCTURE,
      payload: { planetId: "home", area: 1, buildingType: BuildingType.COMMAND_CENTER },
    }
    const stored = { ...submission, id: "a877f827-8e11-4e74-8550-380bbfd72301", playerId: "c35b684f-1b52-485f-8cb9-cc3100736849" }

    // Act & Assert
    expect(OrderSubmissionSchema.parse(stored)).toStrictEqual(submission)
    expect(OrderSchema.safeParse(submission).success).toBe(false)
    expect(OrderSchema.parse(stored)).toStrictEqual(stored)
  })
})
