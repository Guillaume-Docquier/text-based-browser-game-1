import type { Item } from "#shared/domain/world/Item.ts"

const TARGET_PER_PLAYER = 12
const DELIVERY_PROGRESS = { METAL: 1, ALLOY: 6 } satisfies Record<Item["type"], number>

export function swarmTarget(startingPlayers: number): number {
  return startingPlayers * TARGET_PER_PLAYER
}

export function swarmProgress(sunDropOff: ReadonlyArray<Pick<Item, "type" | "delivery">>): number {
  return sunDropOff.reduce((total, item) => (item.delivery === undefined ? total : total + DELIVERY_PROGRESS[item.type]), 0)
}
