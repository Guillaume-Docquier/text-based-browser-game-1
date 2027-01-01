import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import type { EntityDelta } from "./EntityDelta.ts"

export type ResourceDelta = EntityDelta<Resource, "location">

export const ResourceDelta = {
  create: (id: ResourceId): ResourceDelta => ({ id }),
}
