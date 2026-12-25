import type { GalaxyView, PlanetView, StarView } from "@api-types"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { planetName, starName } from "../observationLabel.ts"

export type Destination = {
  id: string
  name: string
  label: string
  coordinates: string
  ref: BodyRef
  body: PlanetView | StarView
  star: StarView
}

function destination(star: StarView, body: PlanetView | StarView, name: string, ref: BodyRef): Destination {
  const coordinates = body.coordinates
    .split(":")
    .map((part) => part.padStart(2, "0"))
    .join(":")
  return { id: body.id, name, label: `${name} (${coordinates})`, coordinates, ref, body, star }
}

export function destinations(galaxy: GalaxyView): Map<string, Destination> {
  const options = new Map<string, Destination>()
  for (const { star, planets } of galaxy.systems) {
    options.set(star.id, destination(star, star, starName(star), BodyRef.star({ starId: star.id })))
    for (const planet of planets) {
      options.set(planet.id, destination(star, planet, planetName(planet), BodyRef.planet({ planetId: planet.id })))
    }
  }
  return options
}
