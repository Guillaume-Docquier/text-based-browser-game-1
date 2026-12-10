import { describe, expect, it } from "vitest"
import { CreditRules } from "./CreditRules.ts"

describe("Credits", () => {
  describe("cost", () => {
    it("should round each cost up", () => {
      // Arrange
      const costs = [2.1, 2.9, 3, 0]

      // Act
      const cost = costs.map(CreditRules.cost)

      // Assert
      expect(cost).toStrictEqual([3, 3, 3, 0])
    })
  })

  describe("income", () => {
    it("should round each income down", () => {
      // Arrange
      const incomes = [2.1, 2.9, 3, 0]

      // Act
      const income = incomes.map(CreditRules.income)

      // Assert
      expect(income).toStrictEqual([2, 2, 3, 0])
    })
  })
})
