import { composeStories } from "@storybook/react-vite"
import { describe, it, expect } from "vitest"
import { page } from "vitest/browser"
import * as stories from "./PlayerScores.stories.tsx"
const { CloseShares, Interactive } = composeStories(stories)
describe("public transport points", () => {
  it("should distinguish close shares and preserve equal entitlements", async () => {
    await CloseShares.run()
    const table = page.getByRole("table", { name: "Contribution points" })
    for (const [alias, label] of [
      ["Alice", "0.49999"],
      ["Bob", "0.50001"],
      ["Cam", "0.49999"],
      ["Dee", "0.00"],
      ["Eva", "0.00000000000000000001"],
    ]) {
      await expect
        .element(table.getByRole("row", { name: new RegExp("^" + alias + " ") }).getByRole("cell", { name: label, exact: true }))
        .toBeVisible()
    }
  })

  it("should normally display fractional shares to two decimal places", async () => {
    await Interactive.run()
    await expect.element(page.getByRole("row", { name: /^Alice / }).getByRole("cell", { name: "0.33", exact: true })).toBeVisible()
    await expect.element(page.getByRole("row", { name: /^Bob / }).getByRole("cell", { name: "0.67", exact: true })).toBeVisible()
  })
})
