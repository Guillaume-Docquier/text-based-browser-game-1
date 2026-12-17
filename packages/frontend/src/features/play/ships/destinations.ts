import type { Galaxy, Planet, StarSystem } from "@api-types"
import { BodyRef } from "shared/domain/world/BodyRef.ts"

export type Destination = {
  id: string
  label: string
  coordinates: string
  ref: BodyRef
  body: Planet | StarSystem["star"]
  star: StarSystem["star"]
}

export function destinations(galaxy: Galaxy): Map<string, Destination> {
  const options = new Map<string, Destination>()
  for (const { star, planets } of galaxy.systems) {
    for (const body of [star, ...planets]) {
      const ref = "biome" in body ? BodyRef.planet({ planetId: body.id }) : BodyRef.star({ starId: body.id })
      const coordinates = body.coordinates
        .split(":")
        .map((part) => part.padStart(2, "0"))
        .join(":")
      options.set(body.id, { id: body.id, label: `${body.name} (${coordinates})`, coordinates, ref, body, star })
    }
  }
  return options
}
