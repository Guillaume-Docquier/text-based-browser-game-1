import type { GalaxyView, KnownPlanetView, PlanetView, StarView } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { planetName, starName } from "../observationLabel.ts"

type DestinationDetails = {
  id: string
  name: string
  label: string
  coordinates: string
  star: StarView
}

export type Destination = DestinationDetails &
  (
    | { type: typeof BodyRefType.PLANET; body: PlanetView; ref: ReturnType<typeof BodyRef.planet> }
    | { type: typeof BodyRefType.STAR; body: StarView; ref: ReturnType<typeof BodyRef.star> }
  )

export function knownPlanet(destination: Destination | undefined): KnownPlanetView | undefined {
  if (destination?.type === BodyRefType.PLANET && destination.body.state !== ObservationState.UNKNOWN) {
    return destination.body
  }
  return undefined
}

function destinationDetails(star: StarView, body: PlanetView | StarView, name: string): DestinationDetails {
  const coordinates = body.coordinates
    .split(":")
    .map((part) => part.padStart(2, "0"))
    .join(":")
  return { id: body.id, name, label: `${name} (${coordinates})`, coordinates, star }
}

export function destinations(galaxy: GalaxyView): Map<string, Destination> {
  const options = new Map<string, Destination>()
  for (const { star, planets } of galaxy.systems) {
    options.set(star.id, {
      ...destinationDetails(star, star, starName(star)),
      type: BodyRefType.STAR,
      body: star,
      ref: BodyRef.star({ starId: star.id }),
    })
    for (const planet of planets) {
      options.set(planet.id, {
        ...destinationDetails(star, planet, planetName(planet)),
        type: BodyRefType.PLANET,
        body: planet,
        ref: BodyRef.planet({ planetId: planet.id }),
      })
    }
  }
  return options
}
