import { ResourceType } from "#shared/domain/world/resources/ResourceType.ts"

export const ResourceTraits: Record<ResourceType, { readonly mass: number }> = {
  [ResourceType.METAL]: { mass: 1 },
}
