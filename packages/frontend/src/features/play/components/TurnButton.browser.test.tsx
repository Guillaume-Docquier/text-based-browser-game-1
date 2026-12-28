import { composeStories } from "@storybook/react-vite"
import type { ReactElement } from "react"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { Button } from "@/components/button.tsx"
import * as stories from "./TurnButton.stories.tsx"

const { Pending, Resolving, Interactive } = composeStories(stories, {
  decorators: [
    (Story): ReactElement => (
      <div className="flex items-center gap-4 p-8">
        <Button variant="outline">Previous control</Button>
        <Story />
        <Button variant="outline">Next control</Button>
      </div>
    ),
  ],
})

async function renderStory(story: typeof Interactive): Promise<void> {
  await story.run()
  await page.getByRole("button", { name: "Previous control" }).click()
}

describe("TurnButton", () => {
  it("should keep the countdown and action visible through lock-in and cancellation", async () => {
    await renderStory(Interactive)
    const lock = page.getByRole("button", { name: "Lock in", exact: true })
    const cancel = page.getByRole("button", { name: "Cancel", exact: true })
    const timer = page.getByRole("timer")
    await page.mark("Read the action before hovering or focusing it", async () => {
      await expect.element(page.getByText("Lock in", { exact: true })).toBeVisible()
      await expect.element(timer).toBeVisible()
      expect(timer.element().textContent).toMatch(/^\d\d:\d\d:\d\d$/)
      await expect.element(page.getByText("Collecting actions")).toBeVisible()
    })
    const position = lock.element().getBoundingClientRect().toJSON()
    await page.mark("Lock in without hiding the deadline", async () => {
      await lock.hover()
      await expect.element(timer).toBeVisible()
      await lock.click()
      await expect.element(page.getByText("Waiting for next turn")).toBeVisible()
      await expect.element(page.getByText("Cancel", { exact: true })).toBeVisible()
      expect(cancel.element().getBoundingClientRect().toJSON()).toStrictEqual(position)
    })
    await page.mark("Cancel and return to collecting actions", async () => {
      await cancel.click()
      await expect.element(lock).toBeEnabled()
      await expect.element(page.getByText("Collecting actions")).toBeVisible()
    })
  })

  it("should support Enter and Space on the same control", async () => {
    await renderStory(Interactive)
    await page.mark("Lock in with the keyboard and keep focus", async () => {
      await userEvent.tab()
      await expect.element(page.getByRole("button", { name: "Lock in" })).toHaveFocus()
      await userEvent.keyboard("{Enter}")
      await expect.element(page.getByRole("button", { name: "Cancel", exact: true })).toHaveFocus()
      await expect.element(page.getByRole("timer")).toBeVisible()
    })
    await page.mark("Cancel with Space and tab to the next control", async () => {
      await userEvent.keyboard(" ")
      await expect.element(page.getByRole("button", { name: "Lock in", exact: true })).toHaveFocus()
      await userEvent.tab()
      await expect.element(page.getByRole("button", { name: "Next control" })).toHaveFocus()
    })
  })

  it("should prevent repeated submissions while pending", async () => {
    await renderStory(Pending)
    await expect.element(page.getByRole("button", { name: "Lock in" })).toBeDisabled()
  })

  it.each([
    [TurnStatus.AWAITING_PROCESSING, "Awaiting processing"],
    [TurnStatus.PROCESSING, "Processing"],
    [TurnStatus.COMPLETED, "Completed"],
  ] as const)("should show %s even for a ready player", async (status, label) => {
    await Resolving.run({ args: { ...Resolving.args, status } })
    await expect.element(page.getByText(label)).toBeVisible()
    await expect.element(page.getByText("Waiting for next turn")).not.toBeInTheDocument()
    await expect.element(page.getByRole("button", { name: "Lock in" })).toBeDisabled()
  })
})
