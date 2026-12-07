import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { ALLOY_RECIPE } from "shared/domain/world/refiningRecipe.ts"
import { createLocatedMetalStub } from "shared/domain/world/warehouse.stub.ts"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import { observedPlanetStub } from "../observation.stub.ts"
import { RefineryPanel, type RefineryPlanning } from "./RefineryPanel.tsx"

describe("RefineryPanel", () => {
  it("should let the player replace an input before submitting a two-metal recipe", async () => {
    const owner = createPlayerStub()
    const planet = observedPlanetStub({ ownerPlayerId: owner.id })
    const building = createBuildingStub({ planetId: planet.id, type: BuildingType.REFINERY })
    const metals = ["first", "second", "third"].map((id) => createLocatedMetalStub(id, planet.id, owner.id))
    const recipe = { ...ALLOY_RECIPE, inputCount: 2 }
    let submitted: Parameters<RefineryPlanning["submit"]> | undefined
    const plan: RefineryPlanning = {
      choicesFor: () => ({ metals, inputCount: recipe.inputCount, outputs: ["owner", "public"] }),
      players: [owner],
      orders: [],
      open: true,
      pending: false,
      error: undefined,
      submit: (...args) => {
        submitted = args
      },
      cancel: () => {},
    }
    await render(<RefineryPanel id={building.id} site={building.site} plan={plan} recipe={recipe} />)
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
      await expect.element(third).toBeDisabled()
      await expect.element(submit).toBeEnabled()
    })
    await page.mark("Replace one selected metal and submit the revised order", async () => {
      await first.click()
      await expect.element(submit).toBeDisabled()
      await third.click()
      await page.getByRole("combobox", { name: "Alloy output" }).selectOptions("public")
      await submit.click()
      expect(submitted).toStrictEqual([building.id, ["second", "third"], "public"])
    })
  })
})
