import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createTransferCargoDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createTransferCargoOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { createResourceStub } from "#shared/domain/world/resources/Resource.stub.ts"
import { NavigationState } from "#shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "#shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "#shared/domain/world/stars/Star.stub.ts"
import { finalizeTransferCargoOrderSubmission, TransferCargoOrderSubmissionError } from "./finalizeTransferCargoOrderSubmission.ts"

describe("finalizeTransferCargoOrderSubmission", () => {
  const playerId = PlayerId.create()
  const planetId = PlanetId.create()
  const at = BodyRef.planet({ planetId })
  const navigation = NavigationState.stationed({ at })
  const transport = createShipStub({ ownerPlayerId: playerId, navigation, type: ShipType.TRANSPORT })
  const from = InventoryRef.ship({ shipId: transport.id })
  const metal = createResourceStub({ location: from })
  const scout = createShipStub({ ownerPlayerId: playerId, navigation, type: ShipType.SCOUT })
  const to = InventoryRef.ship({ shipId: scout.id })
  const draft = createTransferCargoDraftOrderStub({ from, to, playerId, resourceIds: [metal.id] })
  const context = { ships: [transport, scout], planets: [], inventory: [metal], committedOrders: [] }

  it.each([
    { reason: "same inventory", target: transport },
    {
      reason: "different planet",
      target: createShipStub({
        ownerPlayerId: playerId,
        navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: PlanetId.create() }) }),
      }),
    },
    { reason: "another owner", target: createShipStub({ navigation }) },
    {
      reason: "stationed at a star",
      target: createShipStub({
        ownerPlayerId: playerId,
        navigation: NavigationState.stationed({ at: BodyRef.star({ starId: createStarStub().id }) }),
      }),
    },
    {
      reason: "arriving this turn",
      target: createShipStub({
        ownerPlayerId: playerId,
        navigation: NavigationState.inTransit({
          origin: BodyRef.star({ starId: createStarStub().id }),
          destination: at,
          departureSpeed: 2,
          turnsTraveled: 1,
          turnsRequired: 2,
        }),
      }),
    },
  ])("should reject an ineligible endpoint [$reason]", ({ target }) => {
    // Arrange
    const order = { ...draft, to: InventoryRef.ship({ shipId: target.id }) }
    // Act
    const result = finalizeTransferCargoOrderSubmission(order, { ...context, ships: [transport, target] })
    // Assert
    expect(result).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES))
  })

  it.each([null, PlayerId.create()])("should allow direct transfers without control of the planet [%s]", (ownerPlayerId) => {
    // Arrange
    const planets = [{ id: planetId, ownerPlayerId }]
    // Act
    const result = finalizeTransferCargoOrderSubmission(draft, { ...context, planets })
    const unload = finalizeTransferCargoOrderSubmission({ ...draft, to: InventoryRef.planet({ planetId }) }, { ...context, planets })
    // Assert
    expect(result).toStrictEqual(Result.Success({ ...draft, id: expect.any(String), cost: 0 }))
    expect(unload).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.INVALID_INVENTORIES))
  })

  it.each([
    { reason: "empty", ids: [] },
    { reason: "duplicate", ids: [metal.id, metal.id] },
    { reason: "absent", ids: [createResourceStub().id] },
  ])("should reject an invalid batch [$reason]", ({ ids }) => {
    // Arrange
    const order = { ...draft, resourceIds: ids }
    // Act
    const result = finalizeTransferCargoOrderSubmission(order, context)
    // Assert
    expect(result).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.UNAVAILABLE_RESOURCES))
  })

  it.each([ShipType.COLONY, ShipType.SCOUT, ShipType.TRANSPORT])("should reject a transfer to a full $0", (type) => {
    // Arrange
    const ship = { ...scout, type }
    const inventory = [
      metal,
      ...Array.from({ length: { [ShipType.COLONY]: 0, [ShipType.SCOUT]: 1, [ShipType.TRANSPORT]: 4 }[type] }, () =>
        createResourceStub({ location: to }),
      ),
    ]
    // Act
    const result = finalizeTransferCargoOrderSubmission(draft, { ...context, ships: [transport, ship], inventory })
    // Assert
    expect(result).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.INSUFFICIENT_CARGO_SPACE))
  })

  it("should reserve incoming slots across batches and release the exact number sent", () => {
    // Arrange
    const recipient = { ...scout, type: ShipType.TRANSPORT }
    const original = Array.from({ length: 4 }, () => createResourceStub({ location: to }))
    const second = createResourceStub({ location: from })
    const third = createResourceStub({ location: from })
    const sent = createTransferCargoOrderStub({
      playerId,
      from: to,
      to: InventoryRef.planet({ planetId }),
      resourceIds: original.slice(0, 2).map((item) => item.id),
    })
    const received = createTransferCargoOrderStub(draft)
    const state = {
      ...context,
      planets: [{ id: planetId, ownerPlayerId: playerId }],
      ships: [transport, recipient],
      inventory: [metal, second, third, ...original],
      committedOrders: [sent, received],
    }
    // Act
    const last = finalizeTransferCargoOrderSubmission({ ...draft, resourceIds: [second.id] }, state)
    const excess = finalizeTransferCargoOrderSubmission({ ...draft, resourceIds: [second.id, third.id] }, state)
    // Assert
    expect(last).toStrictEqual(Result.Success({ ...draft, resourceIds: [second.id], id: expect.any(String), cost: 0 }))
    expect(excess).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.INSUFFICIENT_CARGO_SPACE))
  })
})
