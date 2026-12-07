import type { PlayerId } from "../players/PlayerId.ts"
import { ItemIdSchema } from "./Item.ts"
import type { PlanetId } from "./planets/PlanetId.ts"
import type { LocatedItem } from "./warehouse.ts"

type LocatedMetal = Extract<LocatedItem, { type: "METAL" }>
export function createLocatedMetalStub(
  id: string,
  planetId: PlanetId,
  producer: PlayerId,
  overrides: Partial<LocatedMetal> = {},
): LocatedMetal {
  return {
    id: ItemIdSchema.parse(id),
    type: "METAL",
    mass: 1,
    producerPlayerId: producer,
    producedTurn: 1,
    originSite: 1,
    originPlanetId: planetId,
    haulHistory: [],
    ownerPlayerId: producer,
    location: { kind: "warehouse", planetId },
    ...overrides,
  }
}
