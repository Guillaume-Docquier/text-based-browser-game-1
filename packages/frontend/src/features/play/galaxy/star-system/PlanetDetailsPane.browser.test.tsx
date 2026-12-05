import { noop } from "@guillaume-docquier/tools-ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import { PlanetDetailsPane } from "./PlanetDetailsPane.tsx"

describe("PlanetDetailsPane", () => {
  it.each([
    { metalDeposit: 12, rate: "3", remaining: "12 metal" },
    { metalDeposit: 0, rate: "0", remaining: "0 metal" },
  ])("should show production and remaining metal for a deposit of $metalDeposit", async ({ metalDeposit, rate, remaining }) => {
    const planet = createPlanetStub({ name: "Atlas", metalProduction: 3, metalDeposit })
    await render(<PlanetDetailsPane planet={planet} isClosing={false} onCloseAnimationEnd={noop} />)
    const attributes = page.getByRole("region", { name: "Planet attributes" })
    await expect.element(attributes.getByText(rate, { exact: true })).toBeVisible()
    await expect.element(attributes.getByText(remaining, { exact: true })).toBeVisible()
  })
})
