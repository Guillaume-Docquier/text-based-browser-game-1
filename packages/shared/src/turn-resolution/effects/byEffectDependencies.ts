import type { Effect } from "./Effect.ts"
import { EffectType } from "./EffectType.ts"

const effectDependencyGraph: Record<EffectType, readonly EffectType[]> = {
  [EffectType.BUILD_SHIP]: [],
  [EffectType.BUILD_STRUCTURE]: [],
  [EffectType.CREDIT_TRANSACTION]: [],
  [EffectType.EXTRACT_METAL]: [],
  [EffectType.SET_PLANET_OWNER]: [],
  [EffectType.TRANSFER_RESOURCE]: [],
  [EffectType.MOVE_SHIP]: [EffectType.TRANSFER_RESOURCE],
  [EffectType.REMOVE_SHIP]: [EffectType.TRANSFER_RESOURCE],
}

function computeRank(type: EffectType): number {
  return 1 + Math.max(0, ...effectDependencyGraph[type].map(computeRank))
}

const ranks = new Map(Object.values(EffectType).map((type) => [type, computeRank(type)]))

export function byEffectDependencies(left: Effect, right: Effect): number {
  return (ranks.get(left.type) ?? 0) - (ranks.get(right.type) ?? 0)
}
