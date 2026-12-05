import { BodyPreset } from "shared/domain/world/BodyPreset.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import earth from "@/assets/planets/earth-small.png"
import frozen from "@/assets/planets/frozen-small.png"
import gas from "@/assets/planets/gas-small.png"
import jupiter from "@/assets/planets/jupiter-small.png"
import mars from "@/assets/planets/mars-small.png"
import mercury from "@/assets/planets/mercury-small.png"
import metallic from "@/assets/planets/metallic-small.png"
import neptune from "@/assets/planets/neptune-small.png"
import oceanic from "@/assets/planets/oceanic-small.png"
import saturn from "@/assets/planets/saturn-small.png"
import uranus from "@/assets/planets/uranus-small.png"
import venus from "@/assets/planets/venus-small.png"
import volcanic from "@/assets/planets/volcanic-small.png"

const PLANET_BIOME_IMAGES = {
  [PlanetBiome.GAS]: gas,
  [PlanetBiome.OCEANIC]: oceanic,
  [PlanetBiome.METALLIC]: metallic,
  [PlanetBiome.FROZEN]: frozen,
  [PlanetBiome.VOLCANIC]: volcanic,
} as const satisfies Record<PlanetBiome, string>

const PRESET_IMAGES: Partial<Record<BodyPreset, string>> = {
  [BodyPreset.MERCURY]: mercury,
  [BodyPreset.VENUS]: venus,
  [BodyPreset.EARTH]: earth,
  [BodyPreset.MARS]: mars,
  [BodyPreset.JUPITER]: jupiter,
  [BodyPreset.SATURN]: saturn,
  [BodyPreset.URANUS]: uranus,
  [BodyPreset.NEPTUNE]: neptune,
}

export function planetImage({ preset, biome }: { preset: BodyPreset; biome: PlanetBiome }): string {
  return PRESET_IMAGES[preset] ?? PLANET_BIOME_IMAGES[biome]
}
