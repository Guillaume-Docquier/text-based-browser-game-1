import type { IncomePassive } from "#shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import type { MetalExtractionPassive } from "./variants/MetalExtractionPassive.ts"

export type Passive = IncomePassive | MetalExtractionPassive
