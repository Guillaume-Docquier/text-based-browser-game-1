import type { IncomePassive } from "#shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import type { ExtractionPassive } from "./variants/ExtractionPassive.ts"

export type Passive = IncomePassive | ExtractionPassive
