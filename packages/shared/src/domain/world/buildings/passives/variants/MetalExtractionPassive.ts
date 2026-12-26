import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"

export type MetalExtractionPassive = { type: typeof PassiveType.METAL_EXTRACTION }
export const MetalExtractionPassive = {
  create: (): MetalExtractionPassive => ({ type: PassiveType.METAL_EXTRACTION }),
}
