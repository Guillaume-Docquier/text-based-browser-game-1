import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { type Locator, page } from "vitest/browser"
import * as stories from "./PlanetView.stories.tsx"

const { Interactive, Unclaimed } = composeStories(stories)
const area = (number: number): Locator => page.getByRole("button", { name: `Area ${number}`, exact: true })

describe("Planet view", () => {
  it("should number the surface clockwise and change selection only on click", async () => {
    await Interactive.run()
    const details = page.getByRole("region", { name: "Area details" })
    await page.mark("Inspect the planet and its empty sites", async () => {
      await expect.element(page.getByText("Owned by Mira")).toBeVisible()
      await expect.element(page.getByText("8 / turn")).toBeVisible()
      await expect.element(page.getByText("1240 metal")).toBeVisible()
      await expect.element(details).toBeEmptyDOMElement()
      const columns = [
        [18, 17, 16],
        [19, 7, 6, 15],
        [8, 2, 1, 5, 14],
        [9, 3, 4, 13],
        [10, 11, 12],
      ]
      const center = area(1).element().getBoundingClientRect()
      const step = center.y - area(2).element().getBoundingClientRect().y
      expect(step).toBeGreaterThan(0)
      for (const [x, column] of columns.entries()) {
        for (const [y, number] of column.entries()) {
          const site = area(number)
          expect(site.element().textContent).toBe("+")
          const rect = site.element().getBoundingClientRect()
          expect((rect.x - center.x) / step).toBeCloseTo(((x - 2) * Math.sqrt(3)) / 2, 1)
          expect((rect.y - center.y) / step).toBeCloseTo(y - (column.length - 1) / 2, 1)
        }
      }
    })
    await page.mark("Select Area 3 and hover over Area 1", async () => {
      await area(3).click()
      await area(1).hover()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "true")
      await expect.element(details.getByRole("heading", { name: "Area 3" })).toBeVisible()
      await expect.element(details.getByText("Empty area")).toBeVisible()
    })
    await page.mark("Move the selection and then clear it", async () => {
      await area(1).click()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "false")
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "true")
      await expect.element(details.getByRole("heading", { name: "Area 1" })).toBeVisible()
      await area(1).click()
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "false")
      await expect.element(details).toBeEmptyDOMElement()
    })
  })

  it("should show only available sites and zero production for a depleted planet", async () => {
    await Unclaimed.run()
    await expect.element(page.getByText("Unclaimed")).toBeVisible()
    await expect.element(page.getByText("0 / turn")).toBeVisible()
    await expect.element(page.getByText("0 metal")).toBeVisible()
    expect(page.getByRole("button", { name: /^Area / }).all()).toHaveLength(2)
  })
})
