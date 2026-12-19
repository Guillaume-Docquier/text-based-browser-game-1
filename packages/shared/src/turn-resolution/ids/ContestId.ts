import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"

export type ContestId = Branded<"ContestId", string>
export const ContestId = {
  claimPlanet: (planetId: PlanetId): ContestId => branded<ContestId>(`claim-planet:${planetId}`),
}
