import { EffectType } from "./EffectType.ts"

export const effectPrerequisites: Record<EffectType, EffectType[]> = {
  [EffectType.BUILD_SHIP]: [],
  [EffectType.BUILD_STRUCTURE]: [],
  [EffectType.CREDIT_TRANSACTION]: [],
  [EffectType.EXTRACT_METAL]: [],
  [EffectType.SET_PLANET_OWNER]: [],
  [EffectType.TRANSFER_RESOURCE]: [],
  [EffectType.MOVE_SHIP]: [EffectType.TRANSFER_RESOURCE],
  [EffectType.REMOVE_SHIP]: [EffectType.TRANSFER_RESOURCE],
}
