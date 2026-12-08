import { Decimal } from "decimal.js"
import { z } from "zod"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Item } from "#shared/domain/world/Item.ts"

export const PointFractionSchema = z.object({
  numerator: z.string().regex(/^(0|[1-9]\d*)$/),
  denominator: z.string().regex(/^[1-9]\d*$/),
})
export type PointFraction = z.infer<typeof PointFractionSchema>
export const ZERO_POINTS: PointFraction = { numerator: "0", denominator: "1" }

// CONSTRAINT: Every round-trip decimal for a finite binary64 distance is an integer multiple of 10^-324.
const LY_DECIMAL_PLACES = 324

function fraction(numerator: bigint, denominator: bigint): PointFraction {
  let a = numerator,
    b = denominator
  while (b !== 0n) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return { numerator: (numerator / a).toString(), denominator: (denominator / a).toString() }
}

export function addPoints(left: PointFraction, right: PointFraction): PointFraction {
  const a = BigInt(left.denominator),
    b = BigInt(right.denominator)
  return fraction(BigInt(left.numerator) * b + BigInt(right.numerator) * a, a * b)
}

function addHauling(weights: Map<PlayerId, bigint>, legs: Item["haulHistory"], multiplier: bigint): void {
  for (const leg of legs) {
    const units = BigInt(new Decimal(String(leg.distance)).toFixed(LY_DECIMAL_PLACES).replace(".", ""))
    weights.set(leg.playerId, (weights.get(leg.playerId) ?? 0n) + units * multiplier)
  }
}

function haulingWeights(item: Item): Map<PlayerId, bigint> {
  const weights = new Map<PlayerId, bigint>()
  if (item.type === "ALLOY") {
    for (const component of item.components) {
      addHauling(weights, component.haulHistory, 1n)
    }
    addHauling(weights, item.haulHistory, BigInt(item.components.length))
  } else {
    addHauling(weights, item.haulHistory, 1n)
  }
  return weights
}

export function transportPoints(sunDropOff: readonly Item[]): ReadonlyMap<PlayerId, PointFraction> {
  const points = new Map<PlayerId, PointFraction>()
  for (const item of sunDropOff) {
    if (item.delivery === undefined) {
      continue
    }
    const weights = haulingWeights(item)
    const pool = item.type === "METAL" ? 1n : 6n
    if (weights.size === 0) {
      weights.set(item.delivery.playerId, 1n)
    }
    const total = Array.from(weights.values()).reduce((sum, weight) => sum + weight, 0n)
    for (const [hauler, weight] of weights) {
      const share = fraction(pool * weight, total)
      points.set(hauler, addPoints(points.get(hauler) ?? ZERO_POINTS, share))
    }
  }
  return points
}
