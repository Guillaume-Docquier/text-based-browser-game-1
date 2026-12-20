import type { KnownPlanet } from "@api-types"

export function metalProduction(planet: KnownPlanet): number {
  return planet.metalDeposit === 0 ? 0 : planet.metalProduction
}

export function remainingDeposit(planet: KnownPlanet): string {
  return `${planet.metalDeposit} metal`
}
