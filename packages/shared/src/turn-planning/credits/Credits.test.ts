import { describe, expect, it } from "vitest"
import { creditCost, creditIncome } from "./Credits.ts"

describe("credit payments", () => {
  it("should round each cost up", () => {
    // Arrange
    const costs = [2.4, 2.4, 3, 0]

    // Act
    const charges = costs.map(creditCost)

    // Assert
    expect(charges).toStrictEqual([3, 3, 3, 0])
  })

  it("should round each income payment down", () => {
    // Arrange
    const payments = [2.9, 2.9, 3, 0]

    // Act
    const income = payments.map(creditIncome)

    // Assert
    expect(income).toStrictEqual([2, 2, 3, 0])
  })
})
