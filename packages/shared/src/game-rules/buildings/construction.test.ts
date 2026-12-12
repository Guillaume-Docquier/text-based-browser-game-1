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
import { canSubmitBuildOrder } from "./construction.ts"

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
    const site = {
      playerId: player.id,
      credits: Credits.create(credits),
      planet: colony,
      buildings: [{ type: BuildingType.COMMAND_CENTER, area: AreaNumber.create(1) }],
      orders: [existing],
    }

    // Act
    const result = canSubmitBuildOrder(shipyard, site)

    // Assert
    expect(result).toBe(allowed)
  })
})
