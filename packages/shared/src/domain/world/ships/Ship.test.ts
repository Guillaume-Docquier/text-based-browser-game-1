import { describe, expect, it } from "vitest"
import { MoveShipOrderDetailsSchema } from "#shared/domain/orders/details/MoveShipOrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { createShipStub } from "./Ship.stub.ts"
import { ShipSchema } from "./Ship.ts"
import { NavigationState } from "./ShipNavigation.ts"

const planet = { type: "PLANET", planetId: createPlanetStub({ id: "terra" }).id } as const
const star = { type: "STAR", starId: createStarStub({ id: "sol" }).id } as const

describe("Ship navigation", () => {
  it.each([planet, star])("should accept a $type as a station and a move destination", (destination) => {
    // Arrange
    const ship = createShipStub({ navigation: { type: NavigationState.STATIONED, at: destination } })
    const order = { type: OrderType.MOVE_SHIP, shipId: ship.id, destination }

    // Act
    const parsedShip = ShipSchema.parse(ship)
    const parsedOrder = MoveShipOrderDetailsSchema.parse(order)

    // Assert
    expect(parsedShip).toStrictEqual(ship)
    expect(parsedOrder).toStrictEqual(order)
  })

  it.each([
    { type: NavigationState.STATIONED, at: { ...planet, starId: star.starId } },
    { type: NavigationState.STATIONED, at: planet, destination: star },
    { type: NavigationState.IN_TRANSIT, origin: planet },
    { type: NavigationState.IN_TRANSIT, destination: star },
    { type: NavigationState.IN_TRANSIT, origin: planet, destination: star, at: star },
  ])("should reject incomplete or conflicting navigation %j", (navigation) => {
    // Arrange
    const ship = createShipStub()

    // Act
    const parsed = ShipSchema.safeParse({ ...ship, navigation })

    // Assert
    expect(parsed.success).toBe(false)
  })
})
