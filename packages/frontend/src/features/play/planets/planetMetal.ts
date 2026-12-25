import type { KnownPlanetView } from "@api-types"

export function metalProduction(planet: KnownPlanetView): number {
  return planet.metalDeposit === 0 ? 0 : planet.metalProduction
}

export function remainingDeposit(planet: KnownPlanetView): string {
  return `${planet.metalDeposit} metal`
}
