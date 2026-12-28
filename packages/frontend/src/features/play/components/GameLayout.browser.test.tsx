import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import * as stories from "./GameLayout.stories.tsx"

const { Interactive } = composeStories(stories)
describe("Play HUD", () => {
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

    await expect.element(page.getByRole("heading", { name: "Sol System" })).toBeVisible()
    checkPointerTargets()
    await page.getByRole("button", { name: "Galaxy", exact: true }).click()
    await page.viewport(375, 667)
    await expect.element(page.getByRole("heading", { name: "Galaxy" })).toBeVisible()
    checkPointerTargets()
  })

  it("should keep controls reachable on a narrow screen", async () => {
    await page.viewport(375, 667)
    await Interactive.run()
    await page.mark("Lock in, cancel and leave the system", async () => {
      await page.getByRole("button", { name: "Lock in", exact: true }).click()
      await page.getByRole("button", { name: "Cancel lock in" }).click()
      const galaxy = page.getByRole("button", { name: "Galaxy", exact: true })
      const reset = page.getByRole("button", { name: "Reset view" })
      const position = galaxy.element().getBoundingClientRect()
      expect(position.left).toBe(16)
      expect(position.top).toBeGreaterThan(page.getByRole("heading", { name: "Sol System" }).element().getBoundingClientRect().bottom)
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
