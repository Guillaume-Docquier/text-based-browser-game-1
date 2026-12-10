import { ModifierType } from "#shared/domain/world/buildings/modifiers/ModifierType.ts"

export type ConstructionCapacityModifier = {
  type: typeof ModifierType.CONSTRUCTION_CAPACITY
  quantity: number
}
export const ConstructionCapacityModifier = {
  create: (quantity: number): ConstructionCapacityModifier => ({ type: ModifierType.CONSTRUCTION_CAPACITY, quantity }),
}
