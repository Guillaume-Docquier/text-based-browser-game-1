import { describe, expect, it } from "vitest"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { ShipRules } from "./ShipRules.ts"

describe("ShipRules.canDepart", () => {
  it.each([ShipType.SCOUT, ShipType.TRANSPORT, ShipType.COLONY])("should allow a stationed %s to depart", (type) => {
    // Arrange
    const ship = createShipStub({ type })
    // Act
    const canDepart = ShipRules.canDepart(ship)
    // Assert
    expect(canDepart).toBe(true)
  })
})
