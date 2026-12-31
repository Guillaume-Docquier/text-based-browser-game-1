import type { Effect } from "./Effect.ts"
import { effectPrerequisites } from "./effectPrerequisites.ts"
import { EffectType } from "./EffectType.ts"

function rank(type: EffectType): number {
  return 1 + Math.max(0, ...effectPrerequisites[type].map(rank))
}
const ranks = new Map(Object.values(EffectType).map((type) => [type, rank(type)]))

export function compareEffects(left: Effect, right: Effect): number {
  return (ranks.get(left.type) ?? 0) - (ranks.get(right.type) ?? 0)
}
