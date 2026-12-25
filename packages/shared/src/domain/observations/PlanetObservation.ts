import type { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Building } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { PlanetBiome } from "#shared/domain/world/planets/PlanetBiome.ts"
import type { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { PlanetName } from "#shared/domain/world/planets/PlanetName.ts"

export type PlanetObservation = Readonly<{
  planetId: PlanetId
  name: PlanetName
  preset: Planet["preset"]
  ownerPlayerId: PlayerId | null
  biome: PlanetBiome
  area: Planet["area"]
  metalProduction: Planet["metalProduction"]
  metalDeposit: Planet["metalDeposit"]
  buildings: readonly Building[]
  observedTurn: TurnNumber
  visibleAtObservation: boolean
}>

export const PlanetObservation = {
  full: ({
    planet,
    buildings,
    observedTurn,
    visibleAtObservation,
  }: {
    planet: Planet
    buildings: readonly Building[]
    observedTurn: TurnNumber
    visibleAtObservation: boolean
  }): PlanetObservation => ({
    planetId: planet.id,
    name: planet.name,
    preset: planet.preset,
    ownerPlayerId: planet.ownerPlayerId,
    biome: planet.biome,
    area: planet.area,
    metalProduction: planet.metalProduction,
    metalDeposit: planet.metalDeposit,
    buildings,
    observedTurn,
    visibleAtObservation,
  }),
}
