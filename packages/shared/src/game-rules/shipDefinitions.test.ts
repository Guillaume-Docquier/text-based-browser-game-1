import { array, assert, integer, nat, property } from "fast-check"
import { describe, it, expect } from "vitest"
import { createPlayerStub } from "#shared/domain/players/Player.stub.ts"
import { ShipIdSchema, ShipType } from "#shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "#shared/domain/world/ships/travel.ts"
import { inspectShip, SHIP_TEMPLATES } from "./shipDefinitions.ts"
import { quoteTravel } from "./travel.ts"
import { inCurrentVision, inSurveyRange, scanSources } from "./vision.ts"
describe("ship inspection", () => {
  it("should meet SHIP-0002 When a colony ship is inspected, it has zero cargo slots, thrust 64 and empty mass 4. It always travels at empty mass at 4 LY per turn and uses the same 1.5 LY current and segment scan radius as other ships.", () => {
    const owner = createPlayerStub().id
    const template = SHIP_TEMPLATES.COLONY_SHIP
    assert(
      property(
        integer({ min: -100, max: 100 }),
        integer({ min: -100, max: 100 }),
        array(nat(), { minLength: 1, maxLength: 5 }),
        (x, y, items) => {
          // Arrange
          const origin: TravelBody = { kind: "planet", id: "origin", name: "Origin", coordinates: "20:30:05", x, y }
          const destination: TravelBody = { ...origin, id: "destination", x: x + 4 }
          const profile = inspectShip(ShipType.COLONY_SHIP, [])
          const ship = {
            id: ShipIdSchema.parse("C-01"),
            ownerPlayerId: owner,
            ...profile,
            planetId: null,
            starId: null,
            trip: null,
            position: destination,
          }
          // Act
          const route = quoteTravel(origin, destination, template, [])
          const sources = scanSources(owner, [], [ship])
          // Assert
          expect(profile).toStrictEqual({ type: "COLONY_SHIP", thrust: 64, emptyMass: 4, cargoSize: 0, currentSpeed: 4, occupiedSlots: 0 })
          expect(route).toMatchObject({ distance: 4, cost: 4, speed: 4, turns: 1 })
          expect(inCurrentVision({ x: destination.x, y: y + 1.5 }, sources)).toBe(true)
          expect(inCurrentVision({ x: destination.x, y: y + 1.50001 }, sources)).toBe(false)
          expect(inSurveyRange({ x: x + 2, y: y + 1.5 }, origin, destination)).toBe(true)
          expect(inSurveyRange({ x: x + 2, y: y + 1.50001 }, origin, destination)).toBe(false)
          for (const cargo of [[0], [1], [0, 0], items]) {
            const invalid = new RangeError("Ship cargo exceeds its slot capacity")
            expect(() => inspectShip(ShipType.COLONY_SHIP, cargo)).toThrow(invalid)
            expect(() => quoteTravel(origin, destination, template, cargo)).toThrow(invalid)
          }
        },
      ),
    )
  })

  it("should meet SHIP-0001 When a scout is inspected, it has one cargo slot, thrust 16 and empty mass 0.25. Under the shared speed formula it travels at 8 LY per turn empty and about 3.58 LY per turn with one mass-one item.", () => {
    // Arrange
    const empty: number[] = []
    const oneItem = [1]
    // Act
    const initial = inspectShip(ShipType.SCOUT, empty)
    const loaded = inspectShip(ShipType.SCOUT, oneItem)
    // Assert
    expect(initial).toStrictEqual({ type: "SCOUT", thrust: 16, emptyMass: 0.25, cargoSize: 1, currentSpeed: 8, occupiedSlots: 0 })
    expect(loaded).toStrictEqual({ ...initial, currentSpeed: Math.sqrt(16 / 1.25), occupiedSlots: 1 })
    expect(inspectShip(ShipType.SCOUT, empty)).toStrictEqual(initial)
  })
})
