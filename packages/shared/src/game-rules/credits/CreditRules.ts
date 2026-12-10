import { Credits } from "#shared/domain/players/Credits.ts"

export const CreditRules = {
  STARTING_BALANCE: Credits.create(100),
  cost: (amount: number): Credits => Credits.create(Math.ceil(amount)),
  income: (amount: number): Credits => Credits.create(Math.floor(amount)),
}
