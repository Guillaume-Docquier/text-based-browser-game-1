import { describe, expect, it } from "vitest"
import { MoveShipOrderDetailsSchema } from "#shared/domain/orders/details/MoveShipOrderDetails.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { NavigationState } from "./NavigationState.ts"
import { NavigationStateType } from "./NavigationStateType.ts"
import { createShipStub } from "./Ship.stub.ts"
import { ShipSchema } from "./Ship.ts"

const planet = BodyRef.planet({ planetId: createPlanetStub({ id: "terra" }).id })
const star = BodyRef.star({ starId: createStarStub({ id: "sol" }).id })

describe("Ship navigation", () => {
  it.each([planet, star])("should accept a $type as a station and a move destination", (destination) => {
    // Arrange
    const ship = createShipStub({ navigation: NavigationState.stationed({ at: destination }) })
    const order = { type: OrderType.MOVE_SHIP, shipId: ship.id, destination }

    // Act
    const parsedShip = ShipSchema.parse(ship)
    const parsedOrder = MoveShipOrderDetailsSchema.parse(order)

    // Assert
    expect(parsedShip).toStrictEqual(ship)
    expect(parsedOrder).toStrictEqual(order)
  })

  it("should preserve the direction of travel between a planet and a star", () => {
    // Arrange
    const ship = createShipStub({ navigation: NavigationState.inTransit({ origin: planet, destination: star }) })

    // Act
    const { navigation } = ShipSchema.parse(ship)

    // Assert
    expect(navigation).toStrictEqual({ type: NavigationStateType.IN_TRANSIT, origin: planet, destination: star })
  })

  it.each([
    { type: NavigationStateType.STATIONED, at: { ...planet, starId: star.starId } },
    { type: NavigationStateType.STATIONED, at: planet, destination: star },
    { type: NavigationStateType.IN_TRANSIT, origin: planet },
    { type: NavigationStateType.IN_TRANSIT, destination: star },
    { type: NavigationStateType.IN_TRANSIT, origin: planet, destination: star, at: star },
  ])("should reject incomplete or conflicting navigation %j", (navigation) => {
    // Arrange
    const ship = createShipStub()

    // Act
    const parsed = ShipSchema.safeParse({ ...ship, navigation })

    // Assert
    expect(parsed.success).toBe(false)
  })
})
