import type { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"

export type ResourceDelta = {
  id: ResourceId
  location: InventoryRef
}
