import { describe, expect, it } from "vitest"
import { Credits } from "./Credits.ts"

describe("Credits", () => {
  describe("Cost", () => {
    it("should round each cost up", () => {
      // Arrange
      const costs = [2.1, 2.9, 3, 0]

      // Act
      const cost = costs.map(Credits.Cost)

      // Assert
      expect(cost).toStrictEqual([3, 3, 3, 0])
    })
  })

  describe("Income", () => {
    it("should round each income down", () => {
      // Arrange
      const incomes = [2.1, 2.9, 3, 0]

      // Act
      const income = incomes.map(Credits.Income)

      // Assert
      expect(income).toStrictEqual([2, 2, 3, 0])
    })
  })
})
