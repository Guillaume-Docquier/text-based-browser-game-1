import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { makeDeterministicId } from "#shared/turn-resolution/ids/makeDeterministicId.ts"

export type ContestId = Branded<"ContestId", string>
const ContestIdSchema = z.uuid().transform(branded<ContestId>)
export const ContestId = {
  claimPlanet: (planetId: PlanetId): ContestId => typedParse(ContestIdSchema, makeDeterministicId(`claim-planet:${planetId}`)),
}
