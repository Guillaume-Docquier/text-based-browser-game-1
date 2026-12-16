import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { distanceFromMapCenter, starHitArea } from "@/testing/mapGeometry.ts"
import * as stories from "./GalaxyMap.stories.tsx"

const { Interactive } = composeStories(stories)

async function renderMap(): Promise<void> {
  await page.viewport(900, 800)
  await Interactive.run()
  await page.getByRole("button", { name: "Reset view" }).click()
}

describe("Galaxy map camera", () => {
  it("should keep overlapping fleets at one position and pin their read-only details", async () => {
    const { InTransit } = composeStories(stories)
    await page.viewport(900, 800)
    await InTransit.run()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const ships = map.getByRole("button", { name: /In transit/ })
    await page.mark("Show each traveling ship and exclude them from the counts", async () => {
      await expect.element(ships.last()).toBeVisible()
      expect(ships.all()).toHaveLength(2)
      expect(ships.first().element().getBoundingClientRect().toJSON()).toStrictEqual(
        ships.last().element().getBoundingClientRect().toJSON(),
      )
      await expect.element(map.getByRole("img")).not.toBeInTheDocument()
    })
    await page.mark("Pin a ship and clear it by clicking the map", async () => {
      await ships.last().click()
      const card = page.getByRole("region", { name: "Ship details" })
      await expect.element(card.getByText("Lyra (30:00:00)")).toBeVisible()
      await expect.element(card.getByText("Iris (31:00:00)")).toBeVisible()
      await expect.element(card.getByRole("combobox")).not.toBeInTheDocument()
      await map.click({ position: { x: 40, y: 40 } })
      await expect.element(card).not.toBeInTheDocument()
    })
  })

  it("should combine opponents across planets and place their count to the right of the player's count", async () => {
    await renderMap()
    const counts = page.getByRole("img", { name: "Sol ships: 1 yours, 2 others" })
    await page.mark("Read both counts above Sol", async () => {
      await expect.element(counts).toHaveTextContent("12")
      const star = starHitArea(page.getByRole("button", { name: "View Sol Star System" }).element()).getBoundingClientRect()
      const row = counts.element().getBoundingClientRect()
      expect(row.x + row.width / 2).toBeCloseTo(star.x + star.width / 2)
      expect(row.bottom).toBeLessThan(star.top)
      expect(getComputedStyle(counts.element()).pointerEvents).toBe("none")
    })
  })

  it("should center and fit a region, refit after wheel zoom, and reset the view", async () => {
    await renderMap()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const region = page.getByRole("button", { name: "Center region 99" })
    const initialBox = region.element().getBoundingClientRect()
    let fittedWidth = 0

    await page.mark("Center and fit a region", async () => {
      await region.click()
      await expect.poll(() => distanceFromMapCenter(map.element(), region.element())).toBeLessThan(1)
      await expect.element(map).toHaveAttribute("aria-busy", "false")
      fittedWidth = region.element().getBoundingClientRect().width
      expect(fittedWidth).toBeGreaterThan(map.element().getBoundingClientRect().width * 0.75)
      expect(fittedWidth).toBeLessThan(map.element().getBoundingClientRect().width)
    })

    await page.mark("Wheel zoom and refit the region", async () => {
      await userEvent.wheel(map, { delta: { y: -200 } })
      await expect.poll(() => region.element().getBoundingClientRect().width).toBeGreaterThan(map.element().getBoundingClientRect().width)
      await region.click()
      await expect.poll(() => region.element().getBoundingClientRect().width).toBeCloseTo(fittedWidth)
      await expect.poll(() => distanceFromMapCenter(map.element(), region.element())).toBeLessThan(1)
      await expect.element(map).toHaveAttribute("aria-busy", "false")
    })

    await page.mark("Reset both zoom and position", async () => {
      await page.getByRole("button", { name: "Reset view" }).click()
      await expect.poll(() => region.element().getBoundingClientRect().width).toBeCloseTo(initialBox.width)
      expect(region.element().getBoundingClientRect().x).toBeCloseTo(initialBox.x)
      expect(region.element().getBoundingClientRect().y).toBeCloseTo(initialBox.y)
    })
  })

  it("should center the selected star while preserving wheel zoom", async () => {
    await renderMap()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const star = page.getByRole("button", { name: "View Sol Star System" })
    const hitArea = starHitArea(star.element())
    const initialWidth = hitArea.getBoundingClientRect().width

    await page.mark("Zoom and select a star", async () => {
      await userEvent.wheel(map, { delta: { y: -200 } })
      await expect.poll(() => hitArea.getBoundingClientRect().width).toBeGreaterThan(initialWidth)
      const zoomedWidth = hitArea.getBoundingClientRect().width
      await star.click()
      await expect.element(page.getByRole("status", { name: "Selection" })).toHaveTextContent("Sol")
      await expect.element(map).toHaveAttribute("aria-busy", "false")
      expect(distanceFromMapCenter(map.element(), hitArea)).toBeLessThan(1)
      expect(hitArea.getBoundingClientRect().width).toBeCloseTo(zoomedWidth)
    })
  })
})
