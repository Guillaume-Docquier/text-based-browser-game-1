import type { OmitOverUnion, UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { BuildingSchema, type Building } from "#shared/domain/world/buildings/Building.ts"
import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"

type BuildingStub = OmitOverUnion<UnbrandedProperties<Building>, "id"> & { id?: string }

export function createBuildingStub(building: BuildingStub): Building {
  return typedParse(BuildingSchema, { id: BuildingId.create(), ...building })
}
