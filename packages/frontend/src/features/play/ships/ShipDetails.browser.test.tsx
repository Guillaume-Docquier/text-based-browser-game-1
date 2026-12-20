import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import * as stories from "./ShipDetails.stories.tsx"

const { Interactive, CommittedMove } = composeStories(stories)

describe("Ship route layout", () => {
  it.each([
    { story: Interactive, route: "In transit", destination: "StarfallCitadelOfTheNorthernFrontier", coordinates: "28:41:10", arrow: "To" },
    { story: CommittedMove, route: "Move order", destination: "Unknown planet", coordinates: "54:23:20", arrow: "Committed destination" },
  ])("should keep both endpoints and the arrow aligned for $route", async ({ story, route, destination, coordinates, arrow }) => {
    await page.viewport(900, 780)
    await story.run()
    const card = page.getByRole("region", { name: "Ship details" })
    await expect.element(card.getByRole("heading", { name: route })).toBeVisible()
    await document.fonts.ready
    const left = card.getByText("ElysiumBeyondTheLastStarsOfAndromeda", { exact: true }).element()
    const right = card.getByText(destination, { exact: true }).element()
    await page.mark("Check the arrow against the center of the whole card", async () => {
      const bounds = card.element().getBoundingClientRect()
      const marker = card.getByRole("img", { name: arrow }).element().getBoundingClientRect()
      expect(marker.x + marker.width / 2).toBeCloseTo(bounds.x + bounds.width / 2, 1)
      expect(left.clientHeight).toBeGreaterThan(parseFloat(getComputedStyle(left).lineHeight))
      expect(left.getBoundingClientRect().right).toBeLessThan(marker.left)
      expect(right.getBoundingClientRect().left).toBeGreaterThan(marker.right)
      for (const name of [left, right]) {
        expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth)
        expect(name.scrollHeight).toBeLessThanOrEqual(name.clientHeight)
      }
      expect(card.element().scrollWidth).toBeLessThanOrEqual(card.element().clientWidth)
    })
    await page.mark("Check the coordinate links below the wrapped names", async () => {
      const start = card.getByRole("link", { name: "18:32:05" }).element().getBoundingClientRect()
      const end = card.getByRole("link", { name: coordinates }).element().getBoundingClientRect()
      expect(start.top).toBeCloseTo(end.top, 1)
      expect(start.top).toBeGreaterThanOrEqual(left.getBoundingClientRect().bottom)
      expect(end.top).toBeGreaterThanOrEqual(right.getBoundingClientRect().bottom)
    })
  })
})
