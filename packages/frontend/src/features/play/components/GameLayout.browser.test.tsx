import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { type Locator, page, userEvent } from "vitest/browser"
import * as stories from "./GameLayout.stories.tsx"

const { Interactive } = composeStories(stories)
describe("Play HUD", () => {
  it("should keep the timer on the left and credits beside Lock in on the right", async () => {
    await page.viewport(1440, 900)
    await Interactive.run()
    await page.mark("Check the positions of the three HUD controls", async () => {
      const timer = page.getByRole("timer").element().getBoundingClientRect()
      const credits = page.getByRole("meter", { name: "Available credits" }).element().getBoundingClientRect()
      const lockIn = page.getByRole("button", { name: "Lock in" }).element().getBoundingClientRect()

      expect(timer.right).toBeLessThan(window.innerWidth / 2)
      expect(credits.left).toBeGreaterThan(window.innerWidth / 2)
      expect(credits.right).toBeLessThan(lockIn.left)
    })
  })

  it("should expand a dock link without moving the map and open it from the keyboard", async () => {
    await page.viewport(1280, 688)
    await Interactive.run()
    const galaxy = page.getByRole("link", { name: "Galaxy" })
    const planets = page.getByRole("link", { name: "Planets" })
    const players = page.getByRole("link", { name: "Players" })
    const map = page.getByRole("group", { name: "Sol Star System map" })
    await page.getByRole("button", { name: "Reset view" }).hover()
    await expect.element(galaxy).toHaveAttribute("aria-current", "page")
    await expect.poll(() => map.element().getBoundingClientRect().width).toBe(1280)
    const width = (): number => players.element().getBoundingClientRect().width
    await page.mark("Move onto the expanded label without displacing the map or its neighbors", async () => {
      await players.hover()
      await expect.poll(width).toBeGreaterThan(120)
      await players.getByText("Players").hover()
      await expect.element(players.getByText("Players")).toBeVisible()
      expect(planets.element().getBoundingClientRect().width).toBe(48)
      expect(map.element().getBoundingClientRect()).toMatchObject({ x: 0, y: 0, width: 1280, height: 688 })
      await page.getByRole("button", { name: "Reset view" }).hover()
      await expect.poll(width).toBe(48)
    })
    await page.mark("Tab through the dock and open Planets", async () => {
      await userEvent.tab()
      await expect.element(galaxy).toHaveFocus()
      await expect.element(galaxy.getByText("Galaxy")).toBeVisible()
      await userEvent.tab()
      await expect.element(galaxy.getByText("Galaxy")).not.toBeVisible()
      await expect.element(planets.getByText("Planets")).toBeVisible()
      await userEvent.keyboard("{Enter}")
      await expect.element(page.getByRole("heading", { name: "Planets" })).toBeVisible()
      await expect.element(planets).toHaveAttribute("aria-current", "page")
    })
  })

  it("should extend the Hangar to the left edge while keeping planet attributes clear of the dock", async () => {
    await page.viewport(1920, 1080)
    await Interactive.run()
    await page.getByRole("button", { name: "View Mercury details" }).click()
    const hangar = page.getByRole("region", { name: "Hangar" })
    const dock = page.getByRole("navigation", { name: "Game navigation" }).element().getBoundingClientRect()
    const attributes = page.getByRole("region", { name: "Planet attributes" })
    expect(attributes.element().getBoundingClientRect().left).toBeGreaterThanOrEqual(dock.right)
    const hangarBounds = hangar.element().getBoundingClientRect()
    const warehouseBounds = page.getByRole("region", { name: "Warehouse" }).element().getBoundingClientRect()
    expect(hangarBounds.left).toBe(0)
    expect(hangarBounds.width).toBe(warehouseBounds.width)
    expect(hangarBounds.top).toBeGreaterThan(dock.bottom)
    expect(hangar.getByRole("heading").element().getBoundingClientRect().left).toBe(
      page
        .getByText(/^Turn \d+$/)
        .element()
        .getBoundingClientRect().left,
    )
  })

  it("should keep the planet centered over the Hangar divider while inspecting an area", async () => {
    await page.viewport(1920, 1080)
    await Interactive.run()
    await page.getByRole("button", { name: "View Mercury details" }).click()
    const center = page.getByRole("button", { name: "Area 1", exact: true })
    const header = page.getByRole("banner").element().getBoundingClientRect()
    const warehouse = page.getByRole("region", { name: "Warehouse" }).element().getBoundingClientRect()
    const initial = center.element().getBoundingClientRect()
    expect(initial.left + initial.width / 2).toBeCloseTo(warehouse.left, 0)
    const centerY = (header.bottom + warehouse.top) / 2
    expect(Math.abs(initial.top + initial.height / 2 - centerY)).toBeLessThan(1)

    const details = page.getByRole("region", { name: "Area details" })
    const empty = details.element().getBoundingClientRect()
    await center.click()
    await expect.element(details).toHaveAccessibleDescription("Area 1")
    expect(center.element().getBoundingClientRect()).toMatchObject({ x: initial.x, y: initial.y, width: initial.width })
    const card = details.element().getBoundingClientRect()
    expect(card.top - header.bottom).toBe(20)
    expect(card.right).toBeLessThan(window.innerWidth)
    expect(card.height).toBe(empty.height)
    expect(card.bottom).toBe(page.getByRole("region", { name: "Planet surface" }).element().getBoundingClientRect().bottom)
  })

  it("should keep the back button in place when opening a planet and returning to the system", async () => {
    await page.viewport(1920, 1080)
    await Interactive.run()
    const galaxy = page.getByRole("button", { name: "Galaxy", exact: true })
    const { x, y } = galaxy.element().getBoundingClientRect()
    await page.getByRole("button", { name: "View Mercury details" }).click()
    const system = page.getByRole("button", { name: "System", exact: true })
    expect(system.element().getBoundingClientRect()).toMatchObject({ x, y })
    await system.click()
    await expect.element(galaxy).toBeVisible()
  })

  it("should keep the credits, title and timer above the map for pointer input", async () => {
    await page.viewport(1280, 688)
    await Interactive.run()
    const bar = page.getByRole("banner")
    function checkPointerTargets(): void {
      for (const target of [page.getByRole("meter"), page.getByRole("heading"), page.getByRole("timer")]) {
        const { x, y, width, height } = target.element().getBoundingClientRect()
        const hit = document.elementFromPoint(x + width / 2, y + height / 2)
        expect(bar.element().contains(hit)).toBe(true)
      }
    }

    await expect.element(page.getByRole("heading", { name: /^System \d{2}:\d{2}$/ })).toBeVisible()
    checkPointerTargets()
    await page.getByRole("button", { name: "Galaxy", exact: true }).click()
    await page.viewport(375, 667)
    await expect.element(page.getByRole("heading", { name: "Galaxy" })).toBeVisible()
    checkPointerTargets()
  })

  it.each([
    { width: 1280, height: 796, top: 76, sectorHeight: 600 },
    { width: 390, height: 774, top: 174, sectorHeight: 500 },
  ])("should fit the Galaxy and center a 12 LY sector view below the HUD at $width px", async ({ width, height, top, sectorHeight }) => {
    await page.viewport(width, height)
    await Interactive.run()
    await page.getByRole("button", { name: "Galaxy", exact: true }).click()
    const map = page.getByRole("group", { name: "Galaxy map" })
    await expect.element(map).toBeVisible()
    const region = (id: string): Locator => map.getByRole("button", { name: `Center region ${id}` })
    expect(map.element().getBoundingClientRect()).toMatchObject({ y: 0, width, height })
    const start = region("00").element().getBoundingClientRect()
    const end = region("99").element().getBoundingClientRect()
    expect(start.top).toBeGreaterThan(top)
    expect(start.top - top).toBeCloseTo(height - end.bottom, 1)
    expect(start.left).toBeCloseTo(width - end.right, 1)

    const target = region("32")
    await target.click()
    await expect.element(map).toHaveAttribute("aria-busy", "false")
    const sector = target.element().getBoundingClientRect()
    expect(sector.height).toBeCloseTo(sectorHeight, 1)
    expect(sector.x + sector.width / 2).toBeCloseTo(width / 2, 1)
    expect(sector.y + sector.height / 2).toBeCloseTo((top + height) / 2, 1)
    await expect.element(page.getByRole("heading", { name: "Sector 32" })).toBeVisible()

    await userEvent.dragAndDrop(map, map, {
      sourcePosition: { x: width / 2, y: height - 150 },
      targetPosition: { x: width / 2, y: height - 250 },
    })
    await expect.poll(() => target.element().getBoundingClientRect().top).toBeLessThan(top)

    await page.getByRole("button", { name: "Reset view" }).click()
    expect(region("00").element().getBoundingClientRect()).toMatchObject({ x: start.x, y: start.y, width: start.width })
  })

  it("should keep controls reachable on a narrow screen", async () => {
    await page.viewport(375, 667)
    await Interactive.run()
    await page.mark("Lock in, cancel and leave the system", async () => {
      await page.getByRole("button", { name: "Lock in", exact: true }).click()
      await page.getByRole("button", { name: "Cancel", exact: true }).click()
      const galaxy = page.getByRole("button", { name: "Galaxy", exact: true })
      const reset = page.getByRole("button", { name: "Reset view" })
      const position = galaxy.element().getBoundingClientRect()
      expect(position.left).toBe(16)
      expect(position.top).toBeGreaterThan(
        page
          .getByRole("heading", { name: /^System \d{2}:\d{2}$/ })
          .element()
          .getBoundingClientRect().bottom,
      )
      expect(position.bottom).toBeLessThan(page.getByRole("navigation", { name: "Game navigation" }).element().getBoundingClientRect().top)
      await galaxy.click()
      await expect.element(page.getByRole("heading", { name: "Galaxy" })).toBeVisible()
      expect(reset.element().getBoundingClientRect()).toMatchObject({ x: position.x, y: position.y })
    })
    await page.mark("Search the planet list", async () => {
      await page.getByRole("link", { name: "Planets" }).click()
      await page.getByRole("textbox", { name: "Search planets" }).fill("Earth")
      await expect.element(page.getByText("1 of 8 planets")).toBeVisible()
    })
  })
})
