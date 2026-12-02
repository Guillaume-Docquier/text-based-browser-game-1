import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { ZERO_POINTS, type PointFraction } from "shared/domain/world/transportPoints.ts"

function rounded(fraction: PointFraction, places: number): string {
  const n = BigInt(fraction.numerator),
    d = BigInt(fraction.denominator)
  const scaled = (2n * n * 10n ** BigInt(places) + d) / (2n * d)
  const digits = scaled.toString().padStart(places + 1, "0")
  const decimals = digits.slice(-places)
  return digits.slice(0, -places) + "." + decimals.slice(0, 2) + decimals.slice(2).replace(/0+$/, "")
}

export function formatPointShares(shares: ReadonlyMap<PlayerId, PointFraction>): ReadonlyMap<PlayerId, string> {
  const candidates = [...shares.values(), ZERO_POINTS].map((value) => ({ value, label: rounded(value, 2) }))
  return new Map(
    Array.from(shares, ([id, value]) => {
      const label = rounded(value, 2)
      let places = 2
      for (const other of candidates) {
        if (other.label !== label || (other.value.numerator === value.numerator && other.value.denominator === value.denominator)) {
          continue
        }
        const a = BigInt(value.denominator),
          b = BigInt(other.value.denominator)
        const difference = BigInt(value.numerator) * b - BigInt(other.value.numerator) * a
        // CONSTRAINT: Round at a scale smaller than the gap between distinct entitlements.
        const magnitude = difference < 0n ? -difference : difference
        places = Math.max(places, (a * b).toString().length - magnitude.toString().length + 1)
      }
      return [id, rounded(value, places)]
    }),
  )
}
