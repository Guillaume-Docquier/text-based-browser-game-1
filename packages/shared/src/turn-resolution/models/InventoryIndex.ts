import { Assert } from "@guillaume-docquier/tools-ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"

function inventoryKey(ref: InventoryRef): string {
  return `${ref.type}:${InventoryRef.id(ref)}`
}

export class InventoryIndex {
  private readonly byId = new Map<ResourceId, Resource>()
  private readonly byInventory = new Map<string, Map<ResourceId, Resource>>()

  public constructor(resources: readonly Resource[]) {
    for (const resource of resources) {
      this.add(resource)
    }
  }

  public contents(ref: InventoryRef): Resource[] {
    const items = this.byInventory.get(inventoryKey(ref))
    return items === undefined ? [] : [...items.values()]
  }

  public values(): Iterable<Resource> {
    return this.byId.values()
  }

  public add(resource: Resource): void {
    this.byId.set(resource.id, resource)
    this.byInventory.getOrInsertComputed(inventoryKey(resource.location), () => new Map()).set(resource.id, resource)
  }

  public transfer(id: ResourceId, to: InventoryRef): void {
    const resource = this.byId.get(id)
    Assert.isDefined(resource)
    const source = this.byInventory.get(inventoryKey(resource.location))
    Assert.isDefined(source)
    source.delete(id)
    this.add({ ...resource, location: { ...to } })
  }
}
