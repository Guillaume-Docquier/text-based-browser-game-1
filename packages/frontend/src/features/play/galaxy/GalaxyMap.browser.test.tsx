import { Assert } from "@guillaume-docquier/tools-ts"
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
  it("should use the vertical span and the entire sector at the camera center", async () => {
    const { Starlight } = composeStories(stories)
    await page.viewport(525, 851)
    await Starlight.run({ args: { ...Starlight.args, galaxy: stories.default.args.galaxy, focus: { point: { x: 350, y: 450 } } } })
    const map = page.getByRole("group", { name: "Galaxy map" })
    const galaxy = page.getByRole("heading", { name: "Galaxy" })
    const sector = page.getByRole("heading", { name: "Sector 43" })

    await page.mark("Resize from just above 20 LY to exactly 20 LY at 8.5x zoom", async () => {
      await expect.element(galaxy).toBeVisible()
      await page.viewport(525, 850)
      await expect.element(sector).toBeVisible()
      await expect.element(page.getByText("1 star · 2 planets")).toBeVisible()
    })
    await page.mark("Zoom in until Sol is outside the viewport but still in the sector", async () => {
      await userEvent.wheel(map, { delta: { y: -800 } })
      await expect
        .poll(() => page.getByRole("button", { name: "View Sol Star System" }).element().getBoundingClientRect().right)
        .toBeLessThan(0)
      await expect.element(sector).toBeVisible()
      await expect.element(page.getByText("1 star · 2 planets")).toBeVisible()
    })
    await page.mark("Pan across the boundary and zoom back out", async () => {
      await page.viewport(525, 525)
      await userEvent.wheel(map, { delta: { y: 800 } })
      await expect
        .poll(() => page.getByRole("button", { name: "Center region 43" }).element().getBoundingClientRect().width)
        .toBeCloseTo(425)
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 400, y: 230 }, targetPosition: { x: 100, y: 230 } })
      await expect.element(page.getByRole("heading", { name: "Sector 44" })).toBeVisible()
      await expect.element(page.getByText("0 stars · 0 planets")).toBeVisible()
      await userEvent.wheel(map, { delta: { y: 500 } })
      await expect.element(galaxy).toBeVisible()
      await expect.element(page.getByText("1 star · 2 planets")).toBeVisible()
    })
  })

  it("should keep a committed ship beside its clickable star and start the dashed route at the ship", async () => {
    const { CommittedMove } = composeStories(stories)
    await page.viewport(900, 800)
    await CommittedMove.run()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const star = map.getByRole("button", { name: "View Lyra Star System" })
    const ship = map.getByRole("button", { name: /Transport, Alice, Lyra/ })
    await page.mark("Check the diagonal route from Lyra to Iris", async () => {
      const origin = starHitArea(star.element()).getBoundingClientRect()
      const marker = ship.element().querySelector("rect")?.getBoundingClientRect()
      const route = map.element().querySelector("line[stroke-dasharray]")?.getBoundingClientRect()
      Assert.isDefined(marker)
      Assert.isDefined(route)
      const x = marker.x + marker.width / 2
      const y = marker.y + marker.height / 2
      const distance = Math.hypot(x - (origin.x + origin.width / 2), y - (origin.y + origin.height / 2))
      expect(distance).toBeLessThan(marker.width / 2 + 3)
      expect(route.left).toBeCloseTo(x, 1)
      expect(route.bottom).toBeCloseTo(y, 1)
    })
    await page.mark("Open the origin system beside the preview", async () => {
      await star.click()
      await expect.element(page.getByRole("status", { name: "Selection" })).toHaveTextContent("Lyra (30:00:00)")
    })
  })

  it("should keep overlapping ships at one position and pin their read-only details", async () => {
    const { InTransit } = composeStories(stories)
    await page.viewport(900, 800)
    await InTransit.run()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const ships = map.getByRole("button", { name: /In transit/ })
    await page.mark("Show each traveling ship and exclude them from the counts", async () => {
      await expect.element(ships.last()).toBeVisible()
      expect(ships.all()).toHaveLength(2)
      const first = ships.first().element().getBoundingClientRect()
      const last = ships.last().element().getBoundingClientRect()
      expect(first.x + first.width / 2).toBeCloseTo(last.x + last.width / 2)
      expect(first.y + first.height / 2).toBeCloseTo(last.y + last.height / 2)
      await expect.element(map.getByRole("img")).not.toBeInTheDocument()
    })
    await page.mark("Pin a ship and clear it by clicking the map", async () => {
      await ships.last().click()
      const card = page.getByRole("region", { name: "Ship details" })
      await expect.element(card.getByRole("link", { name: "30:00:00" })).toBeVisible()
      await expect.element(card.getByRole("link", { name: "31:00:00" })).toBeVisible()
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
    const region = page.getByRole("button", { name: "Center region 09" })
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

    await expect.element(page.getByRole("heading", { name: "Sector 09" })).toBeVisible()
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
      await expect.element(page.getByRole("status", { name: "Selection" })).toHaveTextContent("Sol (00:00:00)")
      await expect.element(map).toHaveAttribute("aria-busy", "false")
      expect(distanceFromMapCenter(map.element(), hitArea)).toBeLessThan(1)
      expect(hitArea.getBoundingClientRect().width).toBeCloseTo(zoomedWidth)
    })
  })
})
