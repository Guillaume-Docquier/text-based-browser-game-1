import { Assert } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { starHitArea } from "@/testing/mapGeometry.ts"
import * as galaxy from "./GalaxyMap.stories.tsx"
import * as system from "./star-system/StarSystemMap.stories.tsx"

function position(layer: Element): { x: number; y: number; scale: number } {
  Assert.isTrue(layer instanceof SVGGraphicsElement)
  const matrix = layer.getScreenCTM()
  Assert.isDefined(matrix)
  return { x: matrix.e, y: matrix.f, scale: matrix.a }
}

describe("Star field", () => {
  it("should keep both galaxy pan rates when focused on a region", async () => {
    await page.viewport(900, 800)
    await composeStories(galaxy).Starlight.run()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const far = map.getByTestId("distant-stars").element()
    const near = map.getByTestId("near-stars").element()
    const region = map.getByRole("button", { name: "Center region 55" }).element()

    await page.mark("Drag the zoomed galaxy left and down", async () => {
      const farStart = position(far)
      const nearStart = position(near)
      const initial = region.getBoundingClientRect()
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 400, y: 300 }, targetPosition: { x: 300, y: 380 } })
      await expect.poll(() => region.getBoundingClientRect().x).toBeCloseTo(initial.x - 100, 1)
      expect(position(far).x - farStart.x).toBeCloseTo(-95, 1)
      expect(position(far).y - farStart.y).toBeCloseTo(76, 1)
      expect(position(near).x - nearStart.x).toBeCloseTo(-90, 1)
      expect(position(near).y - nearStart.y).toBeCloseTo(72, 1)
    })
  })

  it.each([
    {
      name: "Galaxy map",
      story: composeStories(galaxy).Interactive,
      star: "View Sol Star System",
      target: "Center region 32",
      farPan: 0.95,
      nearPan: 0.9,
    },
    {
      name: "Sol Star System map",
      story: composeStories(system).Interactive,
      star: "Return to Galaxy from Sol",
      target: "View Terra details",
      farPan: 0.08,
      nearPan: 0.32,
    },
  ])("should pan and zoom background stars at two depths on the $name", async ({ name, story, star, target, farPan, nearPan }) => {
    await page.viewport(900, 800)
    await story.run()
    const reset = page.getByRole("button", { name: "Reset view" })
    await reset.click()
    const map = page.getByRole("group", { name })
    const body = starHitArea(map.getByRole("button", { name: star }).element())
    const distant = map.getByTestId("distant-stars").element()
    const near = map.getByTestId("near-stars").element()
    const initial = body.getBoundingClientRect()
    const farStart = position(distant)
    const nearStart = position(near)

    await page.mark("Drag the map past the slower background layers", async () => {
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 50, y: 50 }, targetPosition: { x: 130, y: 110 } })
      await expect.poll(() => body.getBoundingClientRect().x).toBeGreaterThan(initial.x + 70)
      const moved = body.getBoundingClientRect()
      expect(position(distant).x - farStart.x).toBeCloseTo((moved.x - initial.x) * farPan, 1)
      expect(position(distant).y - farStart.y).toBeCloseTo((moved.y - initial.y) * farPan, 1)
      expect(position(near).x - nearStart.x).toBeCloseTo((moved.x - initial.x) * nearPan, 1)
      expect(position(near).y - nearStart.y).toBeCloseTo((moved.y - initial.y) * nearPan, 1)
    })

    await page.mark("Zoom off center while keeping the background stars small", async () => {
      const anchor = map.getByRole("button", { name: target })
      const box = anchor.element().getBoundingClientRect()
      const cursorX = box.x + box.width / 2
      const farBefore = position(distant)
      const nearBefore = position(near)
      await userEvent.wheel(anchor, { delta: { y: -1500 } })
      await expect.poll(() => body.getBoundingClientRect().width).toBeGreaterThan(initial.width * 9)
      const farZoom = position(distant).scale / farStart.scale
      const nearZoom = position(near).scale / nearStart.scale
      expect(farZoom).toBeGreaterThan(1)
      expect(nearZoom).toBeGreaterThan(farZoom)
      expect(nearZoom).toBeLessThan(1.5)
      expect(Math.abs(position(distant).x + (cursorX - farBefore.x) * farZoom - cursorX)).toBeLessThan(1)
      expect(Math.abs(position(near).x + (cursorX - nearBefore.x) * nearZoom - cursorX)).toBeLessThan(1)
    })

    await page.mark("Reset both layers", async () => {
      await reset.click()
      await expect.poll(() => position(distant)).toStrictEqual(farStart)
      expect(position(near)).toStrictEqual(nearStart)
    })
  })
})
