import type { PlayerView } from "@api-types"
import { quoteTravel, type TravelBody, type TravelRoute } from "shared/domain/world/ships/travel.ts"
export type VisibleShip = PlayerView["ships"][number]
export function travelBodies(galaxy: PlayerView["galaxy"]): TravelBody[] {
  return galaxy.systems.flatMap(({ star, planets }): TravelBody[] => [
    { kind: "star", id: star.id, coordinates: star.coordinates, name: star.name, x: star.x, y: star.y },
    ...planets.map((planet): TravelBody => ({
      kind: "planet",
      id: planet.id,
      coordinates: planet.coordinates,
      name: planet.name,
      x: planet.x,
      y: planet.y,
    })),
  ])
}
export function shipStation(ship: VisibleShip, bodies: readonly TravelBody[]): TravelBody | undefined {
  return bodies.find((body) => (body.kind === "star" ? body.id === ship.starId : body.id === ship.planetId))
}
export function destinationAtAddress({
  address,
  initialDestination,
  bodies,
}: {
  address: string
  initialDestination: TravelBody | undefined
  bodies: readonly TravelBody[]
}): {
  destination: TravelBody | undefined
  ambiguous: boolean
} {
  const matches = address.trim() === "" ? [] : bodies.filter((body) => body.coordinates === address.trim())
  const destination = initialDestination?.coordinates === address ? initialDestination : matches.length === 1 ? matches[0] : undefined
  return { destination, ambiguous: matches.length > 1 }
}
export function travelDraft(
  ship: VisibleShip,
  origin: TravelBody | undefined,
  destination: TravelBody | undefined,
  ambiguous: boolean,
): { route?: TravelRoute; message?: string } {
  if (destination === undefined || origin === undefined) {
    return { message: ambiguous ? "Use Move here on the intended body to distinguish this address." : "Enter a complete known address." }
  }
  if (origin.kind === destination.kind && origin.id === destination.id) {
    return { message: "Choose a different body." }
  }
  return {
    route: quoteTravel(
      origin,
      destination,
      ship,
      ship.cargo.map((item) => item.mass),
    ),
  }
}
