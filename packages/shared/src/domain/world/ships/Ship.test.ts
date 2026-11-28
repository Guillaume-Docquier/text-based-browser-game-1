import { describe, it, expect } from "vitest"
import { inspectShip, ShipType } from "./Ship.ts"
describe("ship inspection", () => {
  it("should meet SHIP-0001 When a scout is inspected, it has one cargo slot, thrust 16 and empty mass 0.25. Under the shared speed formula it travels at 8 LY per turn empty and about 3.58 LY per turn with one mass-one item.", () => {
    // Arrange
    const empty: number[] = []
    const oneItem = [1]
    // Act
    const initial = inspectShip(ShipType.SCOUT, empty)
    const loaded = inspectShip(ShipType.SCOUT, oneItem)
    // Assert
    expect(initial).toStrictEqual({ type: "SCOUT", thrust: 16, emptyMass: 0.25, cargoSize: 1, currentSpeed: 8, occupiedSlots: 0 })
    expect(loaded).toStrictEqual({ ...initial, currentSpeed: Math.sqrt(16 / 1.25), occupiedSlots: 1 })
    expect(inspectShip(ShipType.SCOUT, empty)).toStrictEqual(initial)
  })
})
