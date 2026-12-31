import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { InventoryRef } from "../InventoryRef.ts"
import { ResourceSchema, type Resource } from "./Resource.ts"
import { ResourceId } from "./ResourceId.ts"
import { ResourceType } from "./ResourceType.ts"

export function createResourceStub(overrides: Partial<UnbrandedProperties<Resource>> = {}): Resource {
  return typedParse(ResourceSchema, {
    id: ResourceId.create(),
    location: InventoryRef.planet({ planetId: PlanetId.create() }),
    type: ResourceType.METAL,
    ...overrides,
  })
}
