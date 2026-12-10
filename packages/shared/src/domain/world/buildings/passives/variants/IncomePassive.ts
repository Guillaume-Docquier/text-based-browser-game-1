import type { Credits } from "#shared/domain/players/Credits.ts"
import { PassiveType } from "#shared/domain/world/buildings/passives/PassiveType.ts"

export type IncomePassive = {
  type: typeof PassiveType.INCOME
  credits: Credits
}
export const IncomePassive = {
  create: (credits: Credits): IncomePassive => ({ type: PassiveType.INCOME, credits }),
}
