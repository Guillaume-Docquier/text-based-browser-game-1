import { describe, expect, it } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "#shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "#shared/domain/world/buildings/Building.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { BUILDING_DEFINITIONS } from "./buildingDefinitions.ts"
import { planetIncome } from "./planetIncome.ts"

describe("planetIncome", () => {
  it("should total the configured income of settled buildings on the owned planet exactly", () => {
    // Arrange
    const owner = createPlayerStub()
    const planet = createPlanetStub({ ownerPlayerId: owner.id })
    const other = createPlanetStub({ ownerPlayerId: owner.id })
    const buildings = [
      createBuildingStub({ planetId: planet.id, type: BuildingType.MINE }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.SHIPYARD }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.REFINERY }),
      createBuildingStub({ planetId: other.id, type: BuildingType.TRADE_CENTER }),
    ]
    const definitions = {
      ...BUILDING_DEFINITIONS,
      MINE: { ...BUILDING_DEFINITIONS.MINE, income: 0.1 },
      SHIPYARD: { ...BUILDING_DEFINITIONS.SHIPYARD, income: 0.2 },
    }

    // Act
    const income = planetIncome(planet, buildings, definitions)
    const unowned = planetIncome({ ...planet, ownerPlayerId: null }, buildings, definitions)
    const empty = planetIncome(planet, [], definitions)

    // Assert
    expect(income).toBe("0.3")
    expect(unowned).toBe("0")
    expect(empty).toBe("0")
  })
})
