import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import { PlanetPage } from "../planets/PlanetPage.tsx"
import { PlayGameContextProvider } from "../PlayContext.tsx"

describe("A visiting transport", () => {
  it("should limit pickup to eligible items and preview delivery to the colony owner", async () => {
    const world = createInventoryPlayContextStub()
    const colonyOwner = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Nova" })
    const gameDetails = { ...world.data.gameDetails, players: [...world.data.gameDetails.players, colonyOwner] }
    world.planet.ownerPlayerId = colonyOwner.id
    world.items[0].ownerPlayerId = colonyOwner.id
    world.items[1].ownerPlayerId = null
    await renderApplicationPage(
      <PlayGameContextProvider {...world.data} gameDetails={gameDetails}>
        <PlanetPage planetId={world.planet.id} />
      </PlayGameContextProvider>,
    )
    const warehouse = page.getByRole("region", { name: "Colony warehouse" })
    const loadPublic = page.getByRole("checkbox", { name: "Load Metal second" })
    await page.mark("Inspect the visible metal without offering a pickup of another player's property", async () => {
      await page.getByRole("button", { name: "Transport T-01", exact: true }).click()
      await expect
        .element(warehouse.getByRole("listitem").filter({ hasText: "Metal first" }).getByText("Owner · Nova", { exact: true }))
        .toBeVisible()
      await expect.element(page.getByRole("checkbox", { name: "Load Metal first" })).not.toBeInTheDocument()
      await loadPublic.click()
      await expect
        .element(
          warehouse
            .getByRole("listitem")
            .filter({ hasText: "Metal second" })
            .getByText(/If pickup succeeds/),
        )
        .toBeVisible()
    })
    await page.mark("Replace the pickup with a delivery and inspect its incoming owner", async () => {
      const delivery = page.getByRole("region", { name: "Unload cargo" })
      await expect.element(delivery.getByRole("option", { name: "Public" })).not.toBeInTheDocument()
      await expect.element(delivery.getByRole("option", { name: "Colony owner" })).toBeInTheDocument()
      await delivery.getByRole("checkbox", { name: "Unload Metal aboard" }).click()
      await expect.element(loadPublic).not.toBeChecked()
      await expect.element(page.getByRole("button", { name: "Submit load" })).toBeDisabled()
      const arrival = warehouse.getByRole("listitem").filter({ hasText: "Metal aboard" })
      await expect.element(arrival.getByText("Owner · Nova", { exact: true })).toBeVisible()
      await expect.element(arrival.getByText(/Draft · Incoming unload/)).toBeVisible()
      await expect.element(arrival.getByText("Unavailable this turn", { exact: true })).toBeVisible()
      await expect.element(page.getByRole("checkbox", { name: "Load Metal aboard" })).not.toBeInTheDocument()
    })
  })
})
