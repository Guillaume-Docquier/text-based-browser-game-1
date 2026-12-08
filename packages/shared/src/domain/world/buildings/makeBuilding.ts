import { z } from "zod"
import { BuildingIdSchema } from "#shared/domain/world/buildings/BuildingId.ts"
import type { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumberSchema } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Infer the literal type and payload schema of each variant.
export function makeBuilding<TBuildingType extends BuildingType, TPayload extends z.ZodObject>({
  type,
  payload,
}: {
  type: TBuildingType
  payload: TPayload
}) {
  return z.object({
    type: z.literal(type),
    id: BuildingIdSchema,
    planetId: PlanetIdSchema,
    area: AreaNumberSchema,
    payload,
  })
}
