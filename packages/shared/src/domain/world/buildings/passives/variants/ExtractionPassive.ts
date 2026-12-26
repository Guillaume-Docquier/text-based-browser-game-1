import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"

export type ExtractionPassive = { type: typeof PassiveType.EXTRACTION }
export const ExtractionPassive = {
  create: (): ExtractionPassive => ({ type: PassiveType.EXTRACTION }),
}
