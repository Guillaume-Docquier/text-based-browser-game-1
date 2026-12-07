import { composeStories } from "@storybook/react-vite"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import * as stories from "./CreditBalance.stories.tsx"

const { Draft, PartiallyCommitted, Insufficient } = composeStories(stories)

describe("CreditBalance", () => {
  it("should show the draft inside the spendable portion of the meter until acceptance and restore the balance on cancellation", async () => {
    const screen = await render(<PartiallyCommitted />)
    const meter = page.getByRole("meter", { name: "Available credits" })
    await page.mark("Read the accepted balance", async () => {
      await expect.element(meter).toHaveAttribute("aria-valuetext", "66 of 100 credits available")
    })
    await page.mark("Read the proposed charge and its portion of the meter", async () => {
      await screen.rerender(<Draft />)
      await expect.element(meter).toHaveAttribute("aria-valuetext", "66 of 100 credits available. Draft would spend 20, leaving 46.")
      await expect.element(page.getByText("Draft −$20 · $46 left")).toBeVisible()
      const bar = meter.element()
      expect(
        Array.from(bar.children, (segment) =>
          Math.round((100 * segment.getBoundingClientRect().width) / bar.getBoundingClientRect().width),
        ),
      ).toStrictEqual([46, 20])
    })
    await page.mark("Read the accepted deduction and the subsequent cancellation", async () => {
      await screen.rerender(<PartiallyCommitted available="46" />)
      await expect.element(meter).toHaveAttribute("aria-valuetext", "46 of 100 credits available")
      await expect.element(page.getByText("Draft −$20 · $46 left")).not.toBeInTheDocument()
      await screen.rerender(<PartiallyCommitted />)
      await expect.element(meter).toHaveAttribute("aria-valuetext", "66 of 100 credits available")
    })
  })

  it("should show the full price of an unaffordable draft with an empty balance", async () => {
    await render(<Insufficient total="0" available="0" draft={{ cost: 10.25, remaining: "-10.25", affordable: false }} />)
    await page.mark("Read the fractional price at zero credits", async () => {
      const meter = page.getByRole("meter", { name: "Available credits" })
      await expect
        .element(meter)
        .toHaveAttribute("aria-valuetext", "0 of 0 credits available. Draft would spend 10.25. Insufficient credits.")
      await expect.element(page.getByText("Draft −$10.25 · insufficient credits")).toBeVisible()
      expect(Array.from(meter.element().children, (segment) => segment.getBoundingClientRect().width)).toStrictEqual([0, 0])
    })
  })
})
