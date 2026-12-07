import { http, HttpResponse } from "msw"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { ALLOY_RECIPE } from "shared/domain/world/refiningRecipe.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { setupBrowserApiWorker } from "@/testing/browserApiWorker.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { PlanetPage } from "./PlanetPage.tsx"

describe("RefineryPanel", () => {
  const worker = setupBrowserApiWorker()

  it("should let the player replace an input before submitting a two-metal recipe granted to a trade center", async () => {
    const world = createInventoryPlayContextStub()
    const building = createBuildingStub({ planetId: world.planet.id, type: BuildingType.TRADE_CENTER })
    world.data.playerView.buildings.push(building)
    const recipe = { ...ALLOY_RECIPE, inputCount: 2 }
    const definitions = {
      ...BUILDING_DEFINITIONS,
      TRADE_CENTER: { ...BUILDING_DEFINITIONS.TRADE_CENTER, actions: [{ type: "refining" as const, recipe }] },
    }
    const submitted = Promise.withResolvers<unknown>()
    worker.use(
      http.post("*/trpc/gameplay.submitOrder", async ({ request }) => {
        submitted.resolve(await request.json())
        return HttpResponse.json([{ result: {} }])
      }),
    )
    await renderApplicationPage(
      <PlayGameContextProvider {...world.data} buildingDefinitions={definitions}>
        <PlanetPage planetId={world.planet.id} />
      </PlayGameContextProvider>,
    )
    await page.getByRole("button", { name: "Hex 1, Trade center" }).click()
    await expect.element(page.getByRole("region", { name: "Trade center refining" })).toBeVisible()
    const first = page.getByRole("checkbox", { name: "Refine Metal first" })
    const second = page.getByRole("checkbox", { name: "Refine Metal second" })
    const third = page.getByRole("checkbox", { name: "Refine Metal third" })
    const submit = page.getByRole("button", { name: "Refine into alloy" })
    await page.mark("Select the number of metals required by this recipe", async () => {
      await expect.element(page.getByText("Choose 2 metals you own in this warehouse")).toBeVisible()
      await first.click()
      await expect.element(submit).toBeDisabled()
      await second.click()
      await expect.element(page.getByText("2 of 2 metals selected")).toBeVisible()
      await expect.element(third).not.toBeInTheDocument()
      await expect.element(submit).toBeEnabled()
    })
    await page.mark("Replace one selected metal and submit the revised order", async () => {
      await first.click()
      await expect.element(submit).toBeDisabled()
      await third.click()
      await page.getByRole("combobox", { name: "Alloy output" }).selectOptions("public")
      await submit.click()
      expect(await submitted.promise).toStrictEqual({
        0: {
          gameId: world.data.playerView.gameId,
          turn: 2,
          payload: { type: "refining", buildingId: building.id, itemIds: ["second", "third"], output: "public" },
        },
      })
    })
  })
})
