import { Assert } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { afterEach, describe, expect, it, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { distanceFromMapCenter, starHitArea } from "@/testing/mapGeometry.ts"
import * as stories from "./StarSystemMap.stories.tsx"

const { Interactive, SolarSystem, ClaimPreviews, StationedShips, PassingThrough, CrossingRoute, PartialVision, FullFog, UnknownStar } =
  composeStories(stories)

async function renderMap(): Promise<void> {
  await page.viewport(900, 800)
  await Interactive.run()
  await page.getByRole("button", { name: "Reset view" }).click()
}

describe("Star System map interactions", () => {
  it("should show the observation age only while hovering over a previously seen planet", async () => {
    await page.viewport(900, 800)
    await PartialVision.run()
    const age = page.getByRole("tooltip")
    const map = page.getByRole("group", { name: "Mira Star System map" })
    await page.getByRole("button", { name: "Reset view" }).hover()

    await page.mark("Read the last observation of the gas planet", async () => {
      const gas = map.getByRole("button", { name: "View Neris details, owned by Leo" })
      await gas.hover()
      await expect.element(age).toHaveTextContent("Last seen 8 turns ago")
      await expect.element(gas.getByText("Leo")).toBeVisible()
    })
    await page.mark("Leave the planet and hover other observation states", async () => {
      await map.getByRole("button", { name: "View Nova details, owned by Leo" }).hover()
      await expect.element(age).not.toBeInTheDocument()
      await map.getByRole("button", { name: "Unknown planet", exact: true }).first().hover()
      await expect.element(age).not.toBeInTheDocument()
      await map.getByRole("button", { name: "Return to Galaxy from Mira" }).hover()
      await expect.element(age).not.toBeInTheDocument()
    })
    await page.mark("Read a survey and a one-turn-old observation in full fog", async () => {
      await FullFog.run()
      const unclaimed = map.getByRole("button", { name: "View Aster details" })
      await unclaimed.hover()
      await expect.element(age).toHaveTextContent("Surveyed this turn")
      await expect.element(unclaimed.getByText("Unclaimed")).toBeVisible()
      await map.getByRole("button", { name: "View Nova details, owned by Leo" }).hover()
      await expect.element(age).toHaveTextContent("Last seen 1 turn ago")
      await map.getByRole("button", { name: "Return to Galaxy from Mira" }).hover()
      await expect.element(age).not.toBeInTheDocument()
    })
  })

  it("should reveal only known bodies and allow selecting unknown ones", async () => {
    await page.viewport(900, 800)
    await UnknownStar.run()
    await page.getByRole("button", { name: "Reset view" }).hover()
    const map = page.getByRole("group", { name: "Unknown star Star System map" })
    const selection = page.getByRole("status", { name: "Selection" })
    const planet = map.getByRole("button", { name: "Unknown planet", exact: true }).first()
    await page.mark("Find the last known planet owner under an unknown star", async () => {
      await expect.element(map.getByRole("button", { name: "View Neris details, owned by Leo" })).toBeVisible()
      await expect.element(planet).toHaveTextContent("Unknown planet?")
      expect(planet.element().querySelector("title")?.textContent).toBe("Unknown planet")
    })
    await page.mark("Open an unknown planet, then return to the galaxy", async () => {
      await planet.click()
      await expect.element(selection).toHaveTextContent("Unknown planet (45:86:04)")
      await map.getByRole("button", { name: "Unknown star", exact: true }).click()
      await expect.element(selection).toHaveTextContent("Galaxy")
    })
  })

  it("should keep each planet selectable and unclaimed under its claim preview", async () => {
    await page.viewport(900, 800)
    await ClaimPreviews.run()
    const selection = page.getByRole("status", { name: "Selection" })
    await page.mark("Open the planet with the draft claim", async () => {
      const mars = page.getByRole("button", { name: "View Mars details" })
      await expect.element(mars).toHaveAccessibleDescription("draft claim")
      await expect.element(mars.getByText("Unclaimed")).toBeVisible()
      await mars.click()
      await expect.element(selection).toHaveTextContent("Mars (00:00:01)")
    })
    await page.mark("Open the planet with the committed claim", async () => {
      const terra = page.getByRole("button", { name: "View Terra details" })
      await expect.element(terra).toHaveAccessibleDescription("committed claim")
      await expect.element(terra.getByText("Unclaimed")).toBeVisible()
      await terra.click()
      await expect.element(selection).toHaveTextContent("Terra (05:04:02)")
    })
  })

  it("should keep a pinned ship visible on hover without moving the map", async () => {
    await page.viewport(900, 800)
    await StationedShips.run()
    const reset = page.getByRole("button", { name: "Reset view" })
    await reset.hover()
    const transports = page.getByRole("button", { name: /Transport, Mira/ })
    const scout = page.getByRole("button", { name: /Scout, Mira/ })
    const colony = page.getByRole("button", { name: /Colony ship, Leo/ })
    const details = page.getByRole("region", { name: "Ship details" })
    const planet = page.getByRole("button", { name: "View Terra details" })
    const before = planet.element().getBoundingClientRect()

    await page.mark("Preview the scout and leave without selecting", async () => {
      await scout.hover()
      await expect.element(details.getByRole("heading", { name: "Scout" })).toBeVisible()
      await expect.element(details.getByText("1 slot", { exact: true })).toBeVisible()
      await expect.element(details.getByText("Stationed")).toBeVisible()
      await expect.element(details.getByText("Terra", { exact: false })).toBeVisible()
      await expect.element(details.getByRole("link", { name: "05:04:02" })).toBeVisible()
      await reset.hover()
      await expect.element(details).not.toBeInTheDocument()
    })
    await page.mark("Keep the first transport pinned when hovering over another owner's ship", async () => {
      await transports.first().click()
      await colony.hover()
      await expect.element(details.getByRole("heading", { name: "Transport" })).toBeVisible()
      await expect.element(transports.first()).toHaveAttribute("aria-pressed", "true")
      await reset.hover()
      await expect.element(details.getByRole("heading", { name: "Transport" })).toBeVisible()
      expect(planet.element().getBoundingClientRect().toJSON()).toStrictEqual(before.toJSON())
    })
    await page.mark("Transfer selection to the other transport and clear it", async () => {
      await transports.last().click()
      await expect.element(transports.first()).toHaveAttribute("aria-pressed", "false")
      await expect.element(transports.last()).toHaveAttribute("aria-pressed", "true")
      await transports.last().click()
      await expect.element(details).not.toBeInTheDocument()
    })
  })

  it("should keep the selected ship through a pan and zoom and clear it on an empty click", async () => {
    await page.viewport(900, 800)
    await StationedShips.run()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const scout = page.getByRole("button", { name: /Scout, Mira/ })
    const size = (): number => scout.element().getBoundingClientRect().width
    const details = page.getByRole("region", { name: "Ship details" })
    await page.mark("Select a ship and pan from empty space", async () => {
      await scout.click()
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 50, y: 50 }, targetPosition: { x: 110, y: 90 } })
      await expect.element(details).toBeVisible()
    })
    await page.mark("Zoom to both limits with the ship selected", async () => {
      await userEvent.wheel(map, { delta: { y: 3000 } })
      await expect.poll(size).toBeCloseTo(20, 1)
      await userEvent.wheel(map, { delta: { y: -3000 } })
      await expect.poll(size).toBeCloseTo(65, 1)
      await expect.element(scout).toHaveAttribute("aria-pressed", "true")
      await expect.element(details).toBeVisible()
    })
    await page.mark("Clear selection from the background", async () => {
      await map.click({ position: { x: 50, y: 50 } })
      await expect.element(details).not.toBeInTheDocument()
    })
  })

  it("should pan the repeated star field with the system and keep it still during off-center zoom", async () => {
    await renderMap()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const star = starHitArea(map.getByRole("button", { name: "Return to Galaxy from Sol" }).element())
    const tile = (): SVGImageElement | null => map.element().querySelector<SVGImageElement>("pattern image")
    await expect.poll(() => tile()?.getAttribute("width")).toBe("300")
    const bitmap = tile()
    Assert.isDefined(bitmap)
    const source = bitmap.href.baseVal
    const image = new Image()
    image.src = source
    await image.decode()
    expect([image.naturalWidth, image.naturalHeight]).toStrictEqual([300, 300])
    const stars = map.element().querySelector<SVGRectElement>('g[mask] rect[fill^="url"]')
    Assert.isDefined(stars)
    function position(): { x: number; y: number; scaleX: number; scaleY: number } {
      const matrix = stars?.getScreenCTM()
      Assert.isDefined(matrix)
      return { x: matrix.e, y: matrix.f, scaleX: matrix.a, scaleY: matrix.d }
    }
    const initial = position()
    const sol = star.getBoundingClientRect()

    await page.mark("Drag the sky and Sol together", async () => {
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 50, y: 50 }, targetPosition: { x: 130, y: 110 } })
      await expect.poll(() => star.getBoundingClientRect().x).toBeGreaterThan(sol.x + 70)
      const moved = star.getBoundingClientRect()
      const current = position()
      expect(current.x - initial.x).toBeCloseTo(moved.x - sol.x, 1)
      expect(current.y - initial.y).toBeCloseTo(moved.y - sol.y, 1)
      expect(tile()?.getAttribute("href")).toBe(source)
    })

    await page.mark("Zoom around Terra without moving or resizing the background stars", async () => {
      const before = position()
      await userEvent.wheel(map.getByRole("button", { name: "View Terra details" }), { delta: { y: -250 } })
      await expect.poll(() => star.getBoundingClientRect().width).toBeGreaterThan(sol.width)
      expect(position()).toStrictEqual(before)
      expect(tile()?.getAttribute("href")).toBe(source)
    })

    await page.mark("Restore the original field", async () => {
      await page.getByRole("button", { name: "Reset view" }).click()
      await expect.poll(position).toStrictEqual(initial)
    })
  })

  it("should show a passing ship at its resolved position and clip a distant route across the system", async () => {
    await page.viewport(900, 800)
    await PassingThrough.run()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const ship = map.getByRole("button", { name: /In transit/ })
    await page.mark("Inspect only the nearby ship and its actual endpoints", async () => {
      await expect.element(ship).toBeVisible()
      await ship.click()
      const details = page.getByRole("region", { name: "Ship details" })
      await expect.element(details.getByRole("heading", { name: "Transport" })).toBeVisible()
      await expect.element(details.getByText("In transit")).toBeVisible()
      await expect.element(details.getByText("Lyra")).toBeVisible()
      await expect.element(details.getByRole("link", { name: "01:10:00" })).toBeVisible()
      await expect.element(details.getByText("Iris")).toBeVisible()
      await expect.element(details.getByRole("link", { name: "01:18:00" })).toBeVisible()
      await expect.element(details.getByText("2 turns")).toBeVisible()
      await expect.element(details.getByRole("button")).not.toBeInTheDocument()
      const bounds = map.element().getBoundingClientRect()
      const marker = ship.element().getBoundingClientRect()
      expect(marker.x + marker.width / 2).toBeCloseTo(bounds.x + bounds.width / 2, 1)
      expect(marker.y + marker.height / 2).toBeCloseTo(bounds.y + (bounds.height * 5) / 7, 1)
    })
    await page.mark("Keep the route across the viewport when the ship is elsewhere", async () => {
      await CrossingRoute.run()
      await expect.element(ship).not.toBeInTheDocument()
      await expect.poll(() => map.element().querySelector("line")?.getBoundingClientRect().width).toBeCloseTo(600, 1)
    })
  })

  it("should stop panning at 75 AU and show only ships inside or on the boundary", async () => {
    await page.viewport(900, 800)
    await PassingThrough.run()
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const scout = map.getByRole("button", { name: /Scout, Mira/ })
    await expect.element(scout).not.toBeInTheDocument()
    for (let i = 0; i < 2; i++) {
      await userEvent.dragAndDrop(map, map, { sourcePosition: { x: 100, y: 570 }, targetPosition: { x: 100, y: 30 } })
    }
    await expect.element(scout).toBeVisible()
    await expect.poll(() => distanceFromMapCenter(map.element(), scout.element())).toBeLessThan(1)
    await expect.element(map.getByRole("button", { name: /Transport, Leo/ })).not.toBeInTheDocument()
    await expect.element(map.getByRole("button", { name: /Transport, Mira/ })).not.toBeInTheDocument()
  })

  it("should display nine distinct Sol bodies on separate orbits", async () => {
    await SolarSystem.run()
    const map = page.getByRole("group", { name: "Sol Star System map" }).element()
    const images = Array.from(map.querySelectorAll<SVGImageElement>('[role="button"] image'))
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
    const transition = pauseTransformTransition(map.element(), hitArea)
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

function pauseTransformTransition(map: Element, star: Element): { readonly animation: CSSTransition | undefined; disconnect: () => void } {
  let transition: CSSTransition | undefined
  const observer = new MutationObserver(() => {
    const animation = map
      .getAnimations({ subtree: true })
      .find(
        (candidate): candidate is CSSTransition =>
          candidate instanceof CSSTransition &&
          candidate.transitionProperty === "transform" &&
          candidate.effect instanceof KeyframeEffect &&
          candidate.effect.target?.contains(star) === true,
      )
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
