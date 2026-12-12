import { describe, expect, it } from "vitest"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import { canSubmitBuildOrder, type ConstructionSite } from "./construction.ts"

describe("construction reservations", () => {
  it.each([
    { credits: 16, allowed: false },
    { credits: 17, allowed: true },
  ])("should reserve costs across planets and capacity per planet with $credits credits", ({ credits, allowed }) => {
    // Arrange
    const player = createPlayerStub({ credits })
    const home = createPlanetStub({ ownerPlayerId: player.id, area: 6 })
    const colony = createPlanetStub({ ownerPlayerId: player.id, area: 6 })
    const mine = { type: OrderType.BUILD_STRUCTURE, buildingType: BuildingType.MINE, planetId: home.id, area: AreaNumber.create(2) }
    const existing = { ...mine, id: OrderId.create(), gameId: GameId.create(1), turn: TurnNumber.create(1), playerId: player.id }
    const shipyard = { ...mine, buildingType: BuildingType.SHIPYARD, planetId: colony.id }
    const site: ConstructionSite = {
      playerId: player.id,
      credits: Credits.create(credits),
      planet: colony,
      buildings: [{ type: BuildingType.COMMAND_CENTER, area: AreaNumber.create(1) }],
      orders: [
        existing,
        {
          id: OrderId.create(),
          gameId: existing.gameId,
          turn: existing.turn,
          playerId: player.id,
          type: OrderType.CLAIM_PLANET,
          shipId: ShipId.create(),
        },
      ],
    }

    // Act
    const result = canSubmitBuildOrder(shipyard, site)

    // Assert
    expect(result).toBe(allowed)
  })

  it.each([
    { area: 1, type: BuildingType.MINE, allowed: false, reason: "occupied area" },
    { area: 2, type: BuildingType.MINE, allowed: false, reason: "reserved area" },
    { area: 5, type: BuildingType.MINE, allowed: false, reason: "outside the surface" },
    { area: 4, type: BuildingType.COMMAND_CENTER, allowed: false, reason: "command center order" },
    { area: 4, type: BuildingType.MINE, allowed: true, reason: "second point of capacity" },
  ])("should check the target hex and available construction capacity [$reason]", ({ area, type, allowed }) => {
    // Arrange
    const player = createPlayerStub({ credits: 20 })
    const planet = createPlanetStub({ ownerPlayerId: player.id, area: 4 })
    const mine = { type: OrderType.BUILD_STRUCTURE, planetId: planet.id, area: AreaNumber.create(2), buildingType: BuildingType.MINE }
    const site = {
      playerId: player.id,
      credits: player.credits,
      planet,
      buildings: [1, 3].map((hex) => ({ type: BuildingType.COMMAND_CENTER, area: AreaNumber.create(hex) })),
      orders: [{ ...mine, id: OrderId.create(), gameId: GameId.create(1), turn: TurnNumber.create(1), playerId: player.id }],
    }

    // Act
    const result = canSubmitBuildOrder({ ...mine, buildingType: type, area: AreaNumber.create(area) }, site)

    // Assert
    expect(result).toBe(allowed)
  })
})
