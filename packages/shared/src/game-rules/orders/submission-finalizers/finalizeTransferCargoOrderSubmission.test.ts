import { Result } from "@guillaume-docquier/tools-ts"
import { describe, it, expect } from "vitest"
import { createTransferCargoDraftOrderStub } from "#shared/domain/orders/DraftOrder.stub.ts"
import { createTransferCargoOrderStub } from "#shared/domain/orders/Order.stub.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { createResourceStub } from "#shared/domain/world/resources/Resource.stub.ts"
import { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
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
  const transport = { ...createShipStub({ ownerPlayerId: playerId, navigation, type: ShipType.TRANSPORT }), cargoCount: 1 }
  const from = InventoryRef.ship({ shipId: transport.id })
  const metal = createResourceStub({ location: from })
  const scout = { ...createShipStub({ ownerPlayerId: playerId, navigation, type: ShipType.SCOUT }), cargoCount: 0 }
  const to = InventoryRef.ship({ shipId: scout.id })
  const draft = createTransferCargoDraftOrderStub({ from, to, playerId, resourceIds: [metal.id] })
  const context = { ships: [transport, scout], planets: [], selectedResources: [metal], committedOrders: [] }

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
          turnsTraveled: 1,
          turnsRequired: 2,
        }),
      }),
    },
  ])("should reject an ineligible endpoint [$reason]", ({ target }) => {
    // Arrange
    const order = { ...draft, to: InventoryRef.ship({ shipId: target.id }) }
    // Act
    const result = finalizeTransferCargoOrderSubmission(order, { ...context, ships: [transport, { ...target, cargoCount: 0 }] })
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

  it("should reject a selected resource that is still in another inventory", () => {
    // Arrange
    const elsewhere = createResourceStub({ location: InventoryRef.planet({ planetId }) })
    const batch = { ...draft, resourceIds: [metal.id, elsewhere.id] }

    // Act
    const result = finalizeTransferCargoOrderSubmission(batch, { ...context, selectedResources: [metal, elsewhere] })

    // Assert
    expect(result).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.UNAVAILABLE_RESOURCES))
  })

  it.each([
    { type: ShipType.COLONY, cargoCount: 0 },
    { type: ShipType.SCOUT, cargoCount: 1 },
    { type: ShipType.TRANSPORT, cargoCount: 4 },
  ])("should reject a transfer to a full $type", ({ type, cargoCount }) => {
    // Arrange
    const ship = { ...scout, type, cargoCount }
    // Act
    const result = finalizeTransferCargoOrderSubmission(draft, { ...context, ships: [ship, transport] })
    // Assert
    expect(result).toStrictEqual(Result.Failure(TransferCargoOrderSubmissionError.INSUFFICIENT_CARGO_SPACE))
  })

  it("should reserve incoming slots across batches and release the exact number sent", () => {
    // Arrange
    const recipient = { ...scout, type: ShipType.TRANSPORT, cargoCount: 4 }
    const second = createResourceStub({ location: from })
    const third = createResourceStub({ location: from })
    const sent = createTransferCargoOrderStub({
      playerId,
      from: to,
      to: InventoryRef.planet({ planetId }),
      resourceIds: [ResourceId.create(), ResourceId.create()],
    })
    const received = createTransferCargoOrderStub({ playerId, from: InventoryRef.planet({ planetId }), to })
    const state = {
      ...context,
      planets: [{ id: planetId, ownerPlayerId: playerId }],
      ships: [{ ...transport, cargoCount: 2 }, recipient],
      selectedResources: [second, third],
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
