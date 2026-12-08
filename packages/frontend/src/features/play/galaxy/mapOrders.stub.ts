import type { StarSystem } from "@api-types"
import { Distance, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import type { TravelBody } from "shared/domain/world/ships/travel.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { SHIP_TEMPLATES } from "shared/game-rules/shipDefinitions.ts"
import { quoteTravel, travelSegment } from "shared/game-rules/travel.ts"
import { observedSystemStub } from "../observation.stub.ts"
import type { Departure, MapOrders } from "./mapOrders.ts"

const orbit = Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
export const departureSystem = observedSystemStub(
  createStarSystemStub({
    star: createStarStub({ name: "Vega", x: 30, y: 40 }),
    planets: [createPlanetStub({ name: "Ceres", x: 30 + orbit, y: 40 })],
  }),
)
export const arrivalSystem = observedSystemStub(createStarSystemStub({ star: createStarStub({ name: "Deneb", x: 70, y: 40 }) }))

export function mapOrdersStub({
  destination,
  destinationSystem,
  status,
}: {
  destination: TravelBody
  destinationSystem: StarSystem
  status: Departure["status"]
}): MapOrders {
  const route = quoteTravel({ kind: "star", ...departureSystem.star }, destination, SHIP_TEMPLATES.TRANSPORT, [])
  return {
    departures: [
      {
        type: "depart",
        shipId: ShipIdSchema.parse("T-1"),
        route,
        segment: travelSegment(route, 0),
        status,
        originSystem: departureSystem,
        destinationSystem,
      },
    ],
    positions: [{ id: ShipIdSchema.parse("S-2"), point: { x: 52, y: 52 }, station: undefined, system: undefined }],
    claims: [],
  }
}

export const crossSystemOrders = mapOrdersStub({
  destination: { kind: "star", ...arrivalSystem.star },
  destinationSystem: arrivalSystem,
  status: "Planned",
})
