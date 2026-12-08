import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Item } from "#shared/domain/world/Item.ts"

export function productionPoints(sunDropOff: readonly Item[]): ReadonlyMap<PlayerId, number> {
  const points = new Map<PlayerId, number>()
  for (const item of sunDropOff) {
    if (item.delivery === undefined) {
      continue
    }
    const sources = item.type === "METAL" ? [item] : item.components
    for (const source of sources) {
      points.set(source.producerPlayerId, (points.get(source.producerPlayerId) ?? 0) + 1)
    }
  }
  return points
}
