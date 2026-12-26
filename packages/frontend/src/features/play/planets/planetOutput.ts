import type { BuildingView, KnownPlanetView, PlanetView } from "@api-types"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { PassiveType } from "shared/domain/world/buildings/passives/PassiveType.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"

export type PlanetOutput = { metalProduction: number | undefined; income: number | undefined }

export function planetOutput(planet: PlanetView, buildings: readonly BuildingView[]): PlanetOutput {
  let mines = 0
  let income: number | undefined
  if (planet.state === ObservationState.UNKNOWN) {
    return { metalProduction: undefined, income }
  }
  for (const building of buildings) {
    for (const passive of BuildingTraits[building.type].passives) {
      switch (passive.type) {
        case PassiveType.METAL_EXTRACTION:
          mines++
          break
        case PassiveType.INCOME:
          income = (income ?? 0) + passive.credits
          break
      }
    }
  }
  const metalProduction = mines === 0 ? undefined : Math.min(mines * planet.metalDensity, planet.metalDeposit)
  return { metalProduction, income }
}

export function formatOutput(amount: number | undefined, unit: "metal" | "credits"): string {
  return amount === undefined ? "" : `${amount > 0 ? "+" : ""}${amount} ${unit}`
}

export function remainingDeposit(planet: KnownPlanetView): string {
  return `${planet.metalDeposit} metal`
}
