import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ItemSchema } from "shared/domain/world/Item.ts"
import { describe, it, expect } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import { ReleasePanel } from "./ReleasePanel.tsx"

describe("ReleasePanel", () => {
  it("should retain checked identities across reorder and clear an item committed in another view", async () => {
    const producer = createPlayerStub()
    const a = ItemSchema.parse({
        id: "M-atlas-2-5-1",
        type: "METAL",
        mass: 1,
        producerPlayerId: producer.id,
        producedTurn: 5,
        originPlanetId: "atlas",
        originSite: 1,
        haulHistory: [],
      }),
      b = ItemSchema.parse({ ...a, id: "M-atlas-2-5-2" })
    const props = {
      colony: "Atlas",
      items: [a, b],
      eligibleItemIds: [a.id, b.id],
      open: true,
      pending: false,
      orders: [],
      submit: (): void => {},
      cancel: (): void => {},
    }
    const view = await render(<ReleasePanel {...props} />)
    const first = page.getByRole("checkbox", { name: "Release Metal " + a.id }),
      second = page.getByRole("checkbox", { name: "Release Metal " + b.id })
    await page.mark("Retain the exact checked unit when the query returns items in reverse order", async () => {
      await first.click()
      await view.rerender(<ReleasePanel {...props} items={[b, a]} />)
      await expect.element(first).toBeChecked()
      await expect.element(second).not.toBeChecked()
    })
    await page.mark("Remove the stale selection when an external commitment is canceled", async () => {
      await view.rerender(
        <ReleasePanel
          {...props}
          eligibleItemIds={[b.id]}
          orders={[{ id: crypto.randomUUID(), planetId: a.originPlanetId, itemIds: [a.id] }]}
        />,
      )
      await expect.element(first).not.toBeInTheDocument()
      await view.rerender(<ReleasePanel {...props} />)
      await expect.element(first).not.toBeChecked()
    })
  })
})
