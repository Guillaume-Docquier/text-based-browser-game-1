import { Assert } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { afterEach, describe, expect, it, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { distanceFromMapCenter, starHitArea } from "@/testing/mapGeometry.ts"
import * as stories from "./StarSystemMap.stories.tsx"

const { Interactive, SolarSystem } = composeStories(stories)

async function renderMap(): Promise<void> {
  await page.viewport(900, 800)
  await Interactive.run()
  await page.getByRole("button", { name: "Reset view" }).click()
}

describe("Star System map interactions", () => {
  it("should display nine distinct Sol bodies on separate orbits", async () => {
    await SolarSystem.run()
    const map = page.getByRole("group", { name: "Sol Star System map" }).element()
    const images = Array.from(map.querySelectorAll("image"))
    expect(images).toHaveLength(9)
    expect(new Set(images.map((image) => image.href.baseVal)).size).toBe(9)
    const [star, ...planets] = images.map((image) => image.getBoundingClientRect())
    Assert.isDefined(star)
    const distances = planets.map((planet) =>
      Math.hypot(planet.x + planet.width / 2 - star.x - star.width / 2, planet.y + planet.height / 2 - star.y - star.height / 2),
    )
    expect(Math.min(...distances)).toBeGreaterThan(star.width / 2)
    const [first, second] = distances
    Assert.isDefined(first)
    Assert.isDefined(second)
    const slots = distances.map((distance) => 1 + Math.round((distance - first) / (second - first)))
    expect(slots).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 10])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("should paint the hovered planet or star last and restore the original order on leave", async () => {
    await renderMap()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const star = map.getByRole("button", { name: "Return to Galaxy from Sol" })
    const planet = map.getByRole("button", { name: "View Terra details" })
    const bodyOrder = (): Array<string | null> =>
      Array.from(map.element().querySelectorAll('[role="button"]'), (body) => body.getAttribute("aria-label"))

    await page.mark("Hover each body to bring it to the foreground", async () => {
      await planet.hover()
      await expect.poll(() => bodyOrder().at(-1)).toBe("View Terra details")
      await star.hover()
      await expect.poll(() => bodyOrder().at(-1)).toBe("Return to Galaxy from Sol")
    })

    await page.mark("Leave the map to restore the original paint order", async () => {
      await page.getByRole("button", { name: "Reset view" }).hover()
      await expect.poll(bodyOrder).toEqual(["Return to Galaxy from Sol", "View Terra details", "View Mars details"])
    })
  })

  it("should recenter a panned map before signaling Return to Galaxy", async ({ onTestFinished }) => {
    await renderMap()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const star = map.getByRole("button", { name: "Return to Galaxy from Sol" })
    const selection = page.getByRole("status", { name: "Selection" })
    const hitArea = starHitArea(star.element())

    await page.mark("Pan the star away from the center", async () => {
      await userEvent.dragAndDrop(map, map, {
        sourcePosition: { x: 100, y: 100 },
        targetPosition: { x: 180, y: 160 },
      })
      await expect.poll(() => distanceFromMapCenter(map.element(), hitArea)).toBeGreaterThan(80)
    })

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    const transition = pauseTransformTransition(map.element())
    onTestFinished(() => {
      transition.disconnect()
      transition.animation?.cancel()
    })

    await page.mark("Keep the system selected while centering is paused", async () => {
      await star.click()
      await expect.poll(() => transition.animation).toBeDefined()
      transition.disconnect()
      await expect.element(map).toHaveAttribute("aria-busy", "true")
      await expect.element(selection).toHaveTextContent("Sol")
      expect(distanceFromMapCenter(map.element(), hitArea)).toBeGreaterThan(80)
    })

    await page.mark("Finish the real transition before returning to Galaxy", async () => {
      Assert.isDefined(transition.animation)
      transition.animation.finish()
      await expect.element(selection).toHaveTextContent("Galaxy")
      await expect.element(map).toHaveAttribute("aria-busy", "false")
      expect(distanceFromMapCenter(map.element(), hitArea)).toBeLessThan(1)
    })
  })
})

function pauseTransformTransition(map: Element): { readonly animation: CSSTransition | undefined; disconnect: () => void } {
  let transition: CSSTransition | undefined
  const observer = new MutationObserver(() => {
    const animation = map
      .getAnimations({ subtree: true })
      .find((candidate): candidate is CSSTransition => candidate instanceof CSSTransition && candidate.transitionProperty === "transform")
    if (animation !== undefined) {
      animation.pause()
      transition = animation
    }
  })
  observer.observe(map, { attributes: true, subtree: true, attributeFilter: ["transform"] })
  return {
    get animation(): CSSTransition | undefined {
      return transition
    },
    disconnect(): void {
      observer.disconnect()
    },
  }
}
