import type { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import { EffectType } from "../EffectType.ts"

export type TransferResourceEffect = {
  type: typeof EffectType.TRANSFER_RESOURCE
  sourceRef: string
  resourceId: ResourceId
  to: InventoryRef
}
export const TransferResourceEffect = {
  create: (details: Omit<TransferResourceEffect, "type">): TransferResourceEffect => ({ type: EffectType.TRANSFER_RESOURCE, ...details }),
}
