import { describe, it, expect } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { ReleasePanel } from "./ReleasePanel.tsx"

describe("ReleasePanel", () => {
  it("should retain checked identities across reorder and clear an item committed in another view", async () => {
    const world = createInventoryPlayContextStub()
    const [a, b] = world.items
    const order = { id: crypto.randomUUID(), planetId: world.planet.id, itemIds: [a.id] }
    const props = {
      colony: "Atlas",
      items: [a, b],
      planetId: world.planet.id,
      open: true,
      pending: false,
      orders: [],
      submit: (): void => {},
      cancel: (): void => {},
    }
    const view = await render(
      <PlayGameContextProvider {...world.data}>
        <ReleasePanel {...props} />
      </PlayGameContextProvider>,
    )
    const first = page.getByRole("checkbox", { name: "Release Metal " + a.id }),
      second = page.getByRole("checkbox", { name: "Release Metal " + b.id })
    await page.mark("Retain the exact checked unit when the query returns items in reverse order", async () => {
      await first.click()
      await view.rerender(
        <PlayGameContextProvider {...world.data}>
          <ReleasePanel {...props} items={[b, a]} />
        </PlayGameContextProvider>,
      )
      await expect.element(first).toBeChecked()
      await expect.element(second).not.toBeChecked()
      await second.click()
    })
    await page.mark("Keep the other input when a second tab commits and cancels the first item", async () => {
      await view.rerender(
        <PlayGameContextProvider
          {...world.data}
          privatePlanning={world.snapshot([
            { id: order.id, payload: { type: "release", planetId: world.planet.id, itemIds: order.itemIds } },
          ])}
        >
          <ReleasePanel {...props} orders={[order]} />
        </PlayGameContextProvider>,
      )
      await expect.element(first).not.toBeInTheDocument()
      await expect.element(second).toBeChecked()
      await expect.element(page.getByRole("button", { name: "Make public" })).toBeEnabled()
      await view.rerender(
        <PlayGameContextProvider {...world.data}>
          <ReleasePanel {...props} />
        </PlayGameContextProvider>,
      )
      await expect.element(first).not.toBeChecked()
      await expect.element(second).toBeChecked()
    })
  })
})
