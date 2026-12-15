import { describe, expect, it } from "vitest"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { ShipTraits } from "./ShipTraits.ts"

describe("Ship traits", () => {
  it.each([
    { type: ShipType.SCOUT, emptyMass: 0.25, thrust: 16, cargoSlots: 1 },
    { type: ShipType.TRANSPORT, emptyMass: 4, thrust: 64, cargoSlots: 4 },
    { type: ShipType.COLONY, emptyMass: 4, thrust: 64, cargoSlots: 0 },
  ])("should give a $type its empty mass, thrust and cargo capacity", ({ type, ...expected }) => {
    // Arrange
    const ship = createShipStub({ type })

    // Act
    const traits = ShipTraits[ship.type]

    // Assert
    expect(traits).toStrictEqual(expected)
  })
})
