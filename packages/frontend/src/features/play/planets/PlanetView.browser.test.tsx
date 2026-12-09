import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { type Locator, page } from "vitest/browser"
import * as stories from "./PlanetView.stories.tsx"

const { Interactive, Unclaimed } = composeStories(stories)
const area = (number: number): Locator => page.getByRole("button", { name: `Area ${number}`, exact: true })

describe("Planet view", () => {
  it("should number the surface clockwise", async () => {
    await Interactive.run()
    await page.mark("Inspect the planet and its surface sites", async () => {
      await expect.element(page.getByText("Owned by Mira")).toBeVisible()
      await expect.element(page.getByText("8 / turn")).toBeVisible()
      await expect.element(page.getByText("1240 metal")).toBeVisible()
      const columns = [
        [18, 17, 16],
        [19, 7, 6, 15],
        [8, 2, 1, 5, 14],
        [9, 3, 4, 13],
        [10, 11, 12],
      ]
      await expect.element(area(1)).toHaveAccessibleDescription("Command center")
      await expect.element(area(2)).toHaveTextContent("+")
      const center = area(1).element().getBoundingClientRect()
      const step = center.y - area(2).element().getBoundingClientRect().y
      expect(step).toBeGreaterThan(0)
      for (const [x, column] of columns.entries()) {
        for (const [y, number] of column.entries()) {
          const site = area(number)

          const rect = site.element().getBoundingClientRect()
          expect((rect.x - center.x) / step).toBeCloseTo(((x - 2) * Math.sqrt(3)) / 2, 1)
          expect((rect.y - center.y) / step).toBeCloseTo(y - (column.length - 1) / 2, 1)
        }
      }
    })
  })

  it("should preview hovered areas until a click pins the details", async () => {
    await Interactive.run()
    const details = page.getByRole("region", { name: "Area details" })
    const back = page.getByRole("button", { name: "Back to star system" })
    await page.mark("Preview two areas without pinning either", async () => {
      await back.hover()
      await expect.element(details).toBeEmptyDOMElement()
      await area(3).hover()
      await expect.element(details.getByRole("heading", { name: "Area 3" })).toBeVisible()
      await expect.element(details.getByText("Empty area")).toBeVisible()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "false")
      await area(1).hover()
      await expect.element(details.getByRole("heading", { name: "Area 1", exact: true })).toBeVisible()
      await back.hover()
      await expect.element(details).toBeEmptyDOMElement()
    })
    await page.mark("Select Area 3 and hover over Area 1", async () => {
      await area(3).click()
      await back.hover()
      await expect.element(details.getByRole("heading", { name: "Area 3" })).toBeVisible()
      await area(1).hover()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "true")
      await expect.element(details.getByRole("heading", { name: "Area 3" })).toBeVisible()
      await expect.element(details.getByText("Empty area")).toBeVisible()
    })
    await page.mark("Move the selection and then clear it", async () => {
      const buildingImage = area(1).getByAltText("").element()
      const widthBeforeClick = buildingImage.getBoundingClientRect().width
      await area(1).click()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "false")
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "true")
      expect(buildingImage.getBoundingClientRect().width).toBe(widthBeforeClick)
      await expect.element(details.getByRole("heading", { name: "Area 1" })).toBeVisible()
      await expect.element(details.getByText("Command center")).toBeVisible()
      await expect.element(details.getByText("Allows 1 construction per turn.")).toBeVisible()
      await area(1).click()
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "false")
      await expect.element(details).toBeEmptyDOMElement()
      await area(2).hover()
      await expect.element(details.getByRole("heading", { name: "Area 2" })).toBeVisible()
    })
  })

  it("should show only available sites and zero production for a depleted planet", async () => {
    await Unclaimed.run()
    await expect.element(page.getByText("Unclaimed")).toBeVisible()
    await expect.element(page.getByText("0 / turn")).toBeVisible()
    await expect.element(page.getByText("0 metal")).toBeVisible()
    await expect.element(area(1)).toHaveAccessibleDescription("Empty area")
    expect(page.getByRole("button", { name: /^Area / }).all()).toHaveLength(2)
  })
})
