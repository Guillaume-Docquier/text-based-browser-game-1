import type { PlayerId } from "../players/PlayerId.ts"
import type { Item } from "./Item.ts"

export function refiningPoints(sunDropOff: readonly Item[]): ReadonlyMap<PlayerId, number> {
  const awards = new Map<PlayerId, number>()
  for (const item of sunDropOff) {
    if (item.type === "ALLOY" && item.delivery !== undefined) {
      awards.set(item.refinerPlayerId, (awards.get(item.refinerPlayerId) ?? 0) + 2)
    }
  }
  return awards
}
