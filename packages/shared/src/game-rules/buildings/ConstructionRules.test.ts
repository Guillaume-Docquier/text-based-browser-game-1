import { Result } from "@guillaume-docquier/tools-ts"
import { describe, expect, it } from "vitest"
import { createBuildStructureOrderDetailsStub } from "#shared/domain/orders/details/BuildStructureOrderDetails.stub.ts"
import { Credits } from "#shared/domain/players/Credits.ts"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "#shared/domain/world/planets/Planet.stub.ts"
import { ConstructionError, ConstructionRules, type ConstructionContext } from "./ConstructionRules.ts"

const player = createPlayerStub()
const planet = createPlanetStub({ ownerPlayerId: player.id, area: 7 })
const commandCenter = { id: BuildingId.create(), type: BuildingType.COMMAND_CENTER, planetId: planet.id, area: AreaNumber.create(1) }
const context: ConstructionContext = {
  playerId: player.id,
  credits: Credits.create(100),
  planets: [planet],
  buildings: [commandCenter],
  orders: [],
}
const order = createBuildStructureOrderDetailsStub({ planetId: planet.id })

describe("ConstructionRules", () => {
  it("TR-BLD-0004 A build order cannot build a Command Center.", () => {
    // Arrange
    const commandCenterOrder = { ...order, buildingType: BuildingType.COMMAND_CENTER }
    // Act
    const result = ConstructionRules.validate(commandCenterOrder, context)
    // Assert
    expect(result).toStrictEqual(Result.Failure(ConstructionError.BUILDING_NOT_BUILDABLE))
  })

  it.each([
    {
      name: "unowned planet",
      context: { ...context, planets: [{ ...planet, ownerPlayerId: null }] },
      order,
      error: ConstructionError.PLANET_NOT_OWNED,
    },
    { name: "unknown planet", context: { ...context, planets: [] }, order, error: ConstructionError.PLANET_NOT_OWNED },
    { name: "outside surface", context, order: { ...order, area: AreaNumber.create(8) }, error: ConstructionError.INVALID_AREA },
    { name: "occupied area", context, order: { ...order, area: AreaNumber.create(1) }, error: ConstructionError.AREA_OCCUPIED },
    { name: "reserved area", context: { ...context, orders: [order] }, order, error: ConstructionError.AREA_OCCUPIED },
    {
      name: "used capacity",
      context: { ...context, orders: [{ ...order, area: AreaNumber.create(3) }] },
      order,
      error: ConstructionError.CONSTRUCTION_CAPACITY_USED,
    },
    { name: "no command center", context: { ...context, buildings: [] }, order, error: ConstructionError.CONSTRUCTION_CAPACITY_USED },
    {
      name: "insufficient credits",
      context: { ...context, credits: Credits.create(6) },
      order,
      error: ConstructionError.INSUFFICIENT_CREDITS,
    },
    {
      name: "credits committed elsewhere",
      context: { ...context, credits: Credits.create(13), orders: [createBuildStructureOrderDetailsStub()] },
      order,
      error: ConstructionError.INSUFFICIENT_CREDITS,
    },
  ])("should reject $name", ({ context, order, error }) => {
    // Arrange
    const expected = Result.Failure(error)
    // Act
    const result = ConstructionRules.validate(order, context)
    // Assert
    expect(result).toStrictEqual(expected)
  })

  it("should accept an exact remaining balance and add construction modifiers across buildings", () => {
    // Arrange
    const expanded = {
      ...context,
      credits: Credits.create(14),
      buildings: [commandCenter, { ...commandCenter, id: BuildingId.create(), area: AreaNumber.create(3) }],
      orders: [order],
    }
    const lastAreaOrder = { ...order, area: AreaNumber.create(7) }
    // Act
    const result = ConstructionRules.validate(lastAreaOrder, expanded)
    // Assert
    expect(result).toStrictEqual(Result.Success(Credits.create(7)))
    expect(ConstructionRules.capacity(planet.id, expanded.buildings)).toBe(2)
  })
})
