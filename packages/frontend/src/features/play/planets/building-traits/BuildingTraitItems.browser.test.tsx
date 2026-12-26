import { Credits } from "shared/domain/players/Credits.ts"
import { BuildShipAbility } from "shared/domain/world/buildings/abilities/variants/BuildShipAbility.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { ConstructionCapacityModifier } from "shared/domain/world/buildings/modifiers/variants/ConstructionCapacityModifier.ts"
import { IncomePassive } from "shared/domain/world/buildings/passives/variants/IncomePassive.ts"
import { CreditRules } from "shared/game-rules/credits/CreditRules.ts"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import { createPlayGameContextStub } from "../../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../../PlayContext.tsx"
import { BuildingTraitItems } from "./BuildingTraitItems.tsx"

describe("Building traits", () => {
  it("should order modifiers, passives and abilities while keeping each kind's list order", async () => {
    await render(
      <PlayGameContextProvider {...createPlayGameContextStub()}>
        <BuildingTraitItems
          metalDensity={3}
          buildingId={BuildingId.create()}
          actions={undefined}
          traits={{
            cost: Credits.create(0),
            abilities: [BuildShipAbility.create()],
            passives: [IncomePassive.create(CreditRules.income(9)), IncomePassive.create(CreditRules.income(2))],
            modifiers: [ConstructionCapacityModifier.create(3), ConstructionCapacityModifier.create(1)],
          }}
        />
      </PlayGameContextProvider>,
    )

    await page.mark("Read every trait in display order", async () => {
      const items = page.getByRole("list", { name: "Building traits" }).getByRole("listitem")
      await expect.element(items.nth(0)).toHaveTextContent("Construction capacity+3")
      await expect.element(items.nth(1)).toHaveTextContent("Construction capacity+1")
      await expect.element(items.nth(2)).toHaveTextContent("Income per turn+9 credits")
      await expect.element(items.nth(3)).toHaveTextContent("Income per turn+2 credits")
      await expect.element(items.nth(4).getByRole("heading", { name: "Build ship" })).toBeVisible()
      expect(items.all()).toHaveLength(5)
    })
  })
})
