import { Assert, Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createClaimPlanetDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createClaimPlanetOrderStub, createMoveShipOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { ClaimPlanetOrderSubmissionError, finalizeClaimPlanetOrderSubmission } from "./finalizeClaimPlanetOrderSubmission.ts"

function colonyAt(planet: Planet, ownerPlayerId: PlayerId): Ship {
  return createShipStub({
    type: ShipType.COLONY,
    ownerPlayerId,
    navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }),
  })
}

describe("finalizeClaimPlanetOrderSubmission", () => {
  const alice = PlayerId.create()
  const bob = PlayerId.create()

  it.each([
    ["one player", alice],
    ["different players", bob],
  ] as const)("should accept zero-cost claims on the same planet by two ships belonging to %s", (_owners, secondOwner) => {
    // Arrange
    const planet = createPlanetStub()
    const firstShip = colonyAt(planet, alice)
    const secondShip = colonyAt(planet, secondOwner)
    const first = createClaimPlanetDraftOrderStub({ shipId: firstShip.id, playerId: alice })
    const second = createClaimPlanetDraftOrderStub({ shipId: secondShip.id, playerId: secondOwner })

    // Act & Assert
    const firstResult = finalizeClaimPlanetOrderSubmission(first, { ship: firstShip, planet, committedOrders: [] })
    expect(firstResult).toStrictEqual(Result.Success({ ...first, id: expect.any(String), cost: 0 }))
    Assert.isSuccess(firstResult)
    const committedOrders = [firstResult.value].filter((order) => order.playerId === secondOwner)
    const secondResult = finalizeClaimPlanetOrderSubmission(second, { ship: secondShip, planet, committedOrders })
    expect(secondResult).toStrictEqual(Result.Success({ ...second, id: expect.any(String), cost: 0 }))
  })

  it("should require the specified ship to exist in the game", () => {
    // Arrange
    const draft = createClaimPlanetDraftOrderStub()

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship: undefined, planet: undefined, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_FOUND))
  })

  it("should reject another player's colony ship", () => {
    // Arrange
    const planet = createPlanetStub()
    const ship = colonyAt(planet, alice)
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: bob })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_OWNED))
  })

  it.each([ShipType.SCOUT, ShipType.TRANSPORT])("should reject a %s at an unowned planet", (type) => {
    // Arrange
    const planet = createPlanetStub()
    const ship = createShipStub({ type, navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) }) })
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_MISSING_ABILITY))
  })

  it("should reject a colony ship due to arrive this turn", () => {
    // Arrange
    const ship = createShipStub({
      type: ShipType.COLONY,
      navigation: NavigationState.inTransit({
        origin: BodyRef.star({ starId: createStarStub().id }),
        destination: BodyRef.planet({ planetId: createPlanetStub().id }),
        turnsRequired: 2,
        turnsTraveled: 1,
      }),
    })
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet: undefined, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_IN_TRANSIT))
  })

  it("should reject a colony ship stationed at a star", () => {
    // Arrange
    const ship = createShipStub({
      type: ShipType.COLONY,
      navigation: NavigationState.stationed({ at: BodyRef.star({ starId: createStarStub().id }) }),
    })
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet: undefined, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_AT_PLANET))
  })

  it("should require the unowned planet to match the ship's station", () => {
    // Arrange
    const ship = createShipStub({ type: ShipType.COLONY })
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet: createPlanetStub(), committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.SHIP_NOT_AT_PLANET))
  })

  it.each([
    ["the submitting player", alice],
    ["another player", bob],
  ] as const)("should reject a planet owned by %s", (_owner, ownerPlayerId) => {
    // Arrange
    const planet = createPlanetStub({ ownerPlayerId })
    const ship = colonyAt(planet, alice)
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: alice })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet, committedOrders: [] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(ClaimPlanetOrderSubmissionError.PLANET_ALREADY_CLAIMED))
  })

  it.each([
    ["move", createMoveShipOrderStub, ClaimPlanetOrderSubmissionError.SHIP_IS_DEPARTING],
    ["claim", createClaimPlanetOrderStub, ClaimPlanetOrderSubmissionError.SHIP_IS_CLAIMING_PLANET],
  ] as const)("should reject a ship with a committed %s", (_action, createOrder, expectedError) => {
    // Arrange
    const planet = createPlanetStub()
    const ship = colonyAt(planet, alice)
    const draft = createClaimPlanetDraftOrderStub({ shipId: ship.id, playerId: ship.ownerPlayerId })
    const order = createOrder({ shipId: ship.id, playerId: ship.ownerPlayerId })

    // Act
    const result = finalizeClaimPlanetOrderSubmission(draft, { ship, planet, committedOrders: [order] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(expectedError))
  })
})
