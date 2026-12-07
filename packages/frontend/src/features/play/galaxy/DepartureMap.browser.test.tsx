import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import * as stories from "./DepartureMap.stories.tsx"

const { Interactive } = composeStories(stories)

describe("Fleet departure chart", () => {
  it("should preserve legible labels and visible endpoints when the editor narrows", async () => {
    await page.viewport(600, 300)
    await Interactive.run()
    const map = page.getByRole("group", { name: "Galaxy departure map" })
    await page.mark("Narrow the editor and compare its labels with its viewport", async () => {
      await page.viewport(310, 300)
      const svg = map.element()
      const labels = [...svg.querySelectorAll("text")]
      await expect.poll(() => Math.min(...labels.map((label) => label.getBoundingClientRect().height))).toBeGreaterThanOrEqual(12)
      const box = svg.getBoundingClientRect()
      for (const text of labels) {
        const label = text.getBoundingClientRect()
        expect(label.left).toBeGreaterThanOrEqual(box.left)
        expect(label.right).toBeLessThanOrEqual(box.right)
        expect(label.top).toBeGreaterThanOrEqual(box.top)
        expect(label.bottom).toBeLessThanOrEqual(box.bottom)
      }
      await expect.element(map.getByRole("img", { name: "Current position of T-1 at Vega" })).toBeVisible()
      await expect.element(map.getByRole("img", { name: "End of this turn" })).toBeVisible()
    })
  })
})
