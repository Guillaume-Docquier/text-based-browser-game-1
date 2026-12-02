import { composeStories } from "@storybook/react-vite"
import { describe, it, expect } from "vitest"
import { page } from "vitest/browser"
import * as stories from "./Stockpiles.stories.tsx"

const { DeliveredAlloy } = composeStories(stories)
describe("refinery attribution", () => {
  it("should identify the refinery owner and their points beside the source records of a delivered alloy", async () => {
    await DeliveredAlloy.run()
    const pile = page.getByRole("region", { name: "Public drop-off", exact: true })
    await pile.getByText("Alloy A-atlas-3-9", { exact: true }).click()
    await expect.element(pile.getByText("Refining points", { exact: true })).toBeVisible()
    await expect.element(pile.getByText("Vega · 2", { exact: true })).toBeVisible()
    await expect.element(pile.getByText("Turn 16 · Orion", { exact: true })).toBeVisible()
    await expect
      .element(
        pile
          .getByRole("region", { name: "Source metals" })
          .getByText(/^Producer Nova/)
          .first(),
      )
      .toBeVisible()
  })
})
