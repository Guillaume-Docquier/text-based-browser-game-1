import type { Planet } from "@api-types"

export function metalProduction(planet: Planet): number {
  return planet.metalDeposit === 0 ? 0 : planet.metalProduction
}

export function remainingDeposit(planet: Planet): string {
  return `${planet.metalDeposit} metal`
}
