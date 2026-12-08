import { describe, expect, it } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { AcceptedOrderSchema, OrderSchema, SubmitOrderSchema } from "./Order.ts"

describe("orders", () => {
  it("should round-trip each instruction with its identity in the accepted envelope", () => {
    // Arrange
    const id = "00000000-0000-4000-8000-000000000001"
    const scope = { gameId: 1, turn: 3 }
    const identity = { id, playerId: createPlayerStub().id }
    const itemIds = ["M-1", "M-2"]
    const instructions = [
      { type: "movement", shipId: "T-1", destination: { kind: "star", id: "sun" } },
      { type: "load", shipId: "T-1", itemIds },
      { type: "unload", shipId: "T-1", itemIds, output: "owner" },
      { type: "construction", buildingId: id, site: 1, buildingType: "MINE" },
      { type: "shipbuilding", buildingId: id, shipType: "SCOUT" },
      { type: "colonization", shipId: "C-1" },
      { type: "release", planetId: "earth", itemIds },
      { type: "refining", buildingId: id, itemIds: [...itemIds, "M-3", "M-4"], output: "public" },
    ]
    // Act & Assert
    for (const payload of instructions) {
      expect(OrderSchema.parse(payload)).toStrictEqual(payload)
      const request = { ...scope, payload }
      expect(SubmitOrderSchema.parse(request)).toStrictEqual(request)
      expect(AcceptedOrderSchema.parse({ ...request, ...identity })).toStrictEqual({ ...request, ...identity })
      expect(SubmitOrderSchema.safeParse({ ...request, ...identity }).success).toBe(false)
      expect(AcceptedOrderSchema.safeParse(request).success).toBe(false)
    }
    expect(OrderSchema.safeParse({ ...instructions[0], cost: 2 }).success).toBe(false)
    expect(OrderSchema.safeParse({ type: "movement", shipId: "T-1" }).success).toBe(false)
  })
})
