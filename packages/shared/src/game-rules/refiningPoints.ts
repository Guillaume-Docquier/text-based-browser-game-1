import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Item } from "#shared/domain/world/Item.ts"

export function refiningPoints(sunDropOff: readonly Item[]): ReadonlyMap<PlayerId, number> {
  const awards = new Map<PlayerId, number>()
  for (const item of sunDropOff) {
    if (item.type === "ALLOY" && item.delivery !== undefined) {
      awards.set(item.refinerPlayerId, (awards.get(item.refinerPlayerId) ?? 0) + 2)
    }
  }
  return awards
}
