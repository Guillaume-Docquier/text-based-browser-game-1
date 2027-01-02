import { ResourceType } from "#shared/domain/world/resources/ResourceType.ts"

type ResourceTrait = {
  readonly mass: number
}

export const ResourceTraits: Record<ResourceType, ResourceTrait> = {
  [ResourceType.METAL]: { mass: 1 },
}
