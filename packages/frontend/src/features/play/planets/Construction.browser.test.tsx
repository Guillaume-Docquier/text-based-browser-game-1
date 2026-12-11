import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import * as stories from "./Construction.stories.tsx"

const { Interactive, InsufficientCredits, LockedIn } = composeStories(stories)

describe("construction planning", () => {
  it("should preview a build, commits its cost and capacity, then releases both on cancellation", async () => {
    await Interactive.run()
    const area = page.getByRole("button", { name: "Area 2", exact: true })
    const credits = page.getByRole("meter", { name: "Available credits" })
    await page.mark("Draft a refinery on the selected hex", async () => {
      await area.click()
      await page.getByRole("combobox", { name: "Building type" }).click()
      await expect.element(page.getByRole("option", { name: "Command center" })).not.toBeInTheDocument()
      await page.getByRole("option", { name: "Refinery" }).click()
      await expect.element(area).toHaveAttribute("aria-description", "Refinery · Draft")
      await expect.element(credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 12 drafted")
    })
    await page.mark("Commit the construction and inspect the capacity limit", async () => {
      await page.getByRole("button", { name: "Submit build order", exact: true }).click()
      await expect.element(area).toHaveAttribute("aria-description", "Refinery · Committed")
      await expect.element(credits).toHaveAttribute("aria-valuetext", "88 of 100 credits available")
      await expect.element(page.getByText("0 / 1 available", { exact: true })).toBeVisible()
      await page.getByRole("button", { name: "Area 3", exact: true }).click()
      await expect.element(page.getByRole("combobox", { name: "Building type" })).toBeDisabled()
      await expect.element(page.getByText("All construction capacity on this planet has been used this turn.")).toBeVisible()
    })
    await page.mark("Cancel and choose another building", async () => {
      await area.click()
      await page.getByRole("button", { name: "Cancel build order" }).click()
      await expect.element(area).toHaveAttribute("aria-description", "Empty area")
      await expect.element(credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
      await expect.element(page.getByText("1 / 1 available", { exact: true })).toBeVisible()
      await page.getByRole("combobox", { name: "Building type" }).click()
      await page.getByRole("option", { name: "Trade center" }).click()
      await expect.element(credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 5 drafted")
      await page.getByRole("button", { name: "Area 4", exact: true }).click()
      await expect.element(area).toHaveAttribute("aria-description", "Empty area")
      await expect.element(credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    })
  })

  it("should keep an unaffordable selection out of the draft and credit preview", async () => {
    await InsufficientCredits.run()
    await expect.element(page.getByRole("button", { name: "Area 2", exact: true })).toHaveAttribute("aria-description", "Empty area")
    await expect
      .element(page.getByRole("meter", { name: "Available credits" }))
      .toHaveAttribute("aria-valuetext", "6 of 6 credits available")
    await expect.element(page.getByText("Insufficient credits for this building.")).toBeVisible()
    await expect.element(page.getByRole("button", { name: "Submit build order", exact: true })).toBeDisabled()
  })

  it("should prevent submitting and canceling while locked in", async () => {
    await LockedIn.run()
    await expect.element(page.getByRole("button", { name: "Cancel build order" })).toBeDisabled()
    await page.getByRole("button", { name: "Area 2", exact: true }).click()
    await expect.element(page.getByRole("combobox", { name: "Building type" })).toBeDisabled()
    await expect.element(page.getByRole("button", { name: "Submit build order", exact: true })).toBeDisabled()
  })
})
