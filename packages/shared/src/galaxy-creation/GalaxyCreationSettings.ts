export type GalaxyCreationSettings = typeof GalaxyCreationSettings

export const GalaxyCreationSettings = {
  GALAXY_DIAMETER_LIGHT_YEARS: 100,
  REGION_SIZE_LIGHT_YEARS: 10,
  GALAXY_SYSTEMS_COUNT: 1_000 as number,
} as const
