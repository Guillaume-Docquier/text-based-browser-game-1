import { composeStories } from "@storybook/react-vite"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderIdSchema } from "shared/domain/orders/Order.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { planTurn } from "shared/turn-planning/planTurn.ts"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"
import commandCenterArt from "@/assets/buildings/command-center.png"
import oceanicArt from "@/assets/planets/oceanic-small.png"
import { observedPlanetStub } from "../observation.stub.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import * as stories from "./PlanetSurface.stories.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"

const { Interactive } = composeStories(stories)

describe("PlanetSurface", () => {
  it("should meet SURF-0001 When the player reloads or reopens a surface, when building records arrive in a different order, or when a building occupies an empty hex, all existing hexes retain their positions relative to the center.", async () => {
    const planet = observedPlanetStub({ name: "Prospect", area: 8 })
    const elsewhere = createBuildingStub({ planetId: observedPlanetStub().id })
    const center = createBuildingStub({ planetId: planet.id })
    const props = { planet, artwork: oceanicArt }
    const view = await render(<PlanetSurface {...props} buildings={[elsewhere]} />)
    const hexes = page.getByRole("group", { name: "Surface hexes" }).getByRole("button")
    const positions = (): Array<string | null> => hexes.all().map((hex) => hex.element().getAttribute("transform"))
    const initial = positions()

    await page.mark("Choose an empty site before placing a building", async () => {
      expect(initial).toHaveLength(8)
      const [origin, east, southeast] = hexes
        .all()
        .slice(0, 3)
        .map((hex) => hex.element().getBoundingClientRect())
      expect(east.left).toBeGreaterThan(origin.left)
      expect(east.top).toBeCloseTo(origin.top)
      expect(southeast.left).toBeGreaterThan(origin.left)
      expect(southeast.left).toBeLessThan(east.left)
      expect(southeast.top).toBeGreaterThan(east.top)
      await expect.element(page.getByRole("button", { name: "Hex 1, Empty" })).toBeVisible()
      await page.getByRole("button", { name: "Hex 2, Empty" }).click()
    })

    await page.mark("Occupy the center and keep the neighboring site selected", async () => {
      await view.rerender(<PlanetSurface {...props} buildings={[elsewhere, center]} />)
      expect(positions()).toStrictEqual(initial)
      const occupied = page.getByRole("button", { name: "Hex 1, Command center" })
      await expect.element(occupied).toBeVisible()
      expect(occupied.element().querySelector("image")?.getAttribute("href")).toBe(commandCenterArt)
      await expect.element(page.getByRole("button", { name: "Hex 2, Empty" })).toHaveAttribute("aria-pressed", "true")
    })

    await page.mark("Reopen the surface with records in a different order", async () => {
      await view.unmount()
      await render(<PlanetSurface {...props} buildings={[center, elsewhere]} />)
      expect(positions()).toStrictEqual(initial)
      await page.getByRole("button", { name: "Hex 1, Command center" }).click()
      await expect.element(page.getByRole("status", { name: "Selected site" }).getByText("Command center", { exact: true })).toBeVisible()
    })
  })

  it("should preview hovered sites and keep only the pinned area's order editor", async () => {
    await render(<Interactive />)
    const details = page.getByRole("region", { name: "Area details" })
    const yard = page.getByRole("button", { name: "Hex 3, Shipyard" })
    const center = page.getByRole("button", { name: "Hex 1, Command center" })
    const free = page.getByRole("button", { name: "Hex 4, Empty" })
    const draft = page.getByRole("button", { name: "Hex 4, Draft shipyard" })
    const submitted = page.getByRole("button", { name: "Hex 4, Planned shipyard" })
    await page.mark("Inspect before selecting an area", async () => {
      await page.getByRole("heading", { name: "Planet surface" }).hover()
      await expect.element(details).toBeEmptyDOMElement()
      await yard.hover()
      await expect.element(details.getByText("Builds 1 ship per turn.", { exact: true })).toBeVisible()
      await expect.element(details.getByRole("combobox")).not.toBeInTheDocument()
    })
    await page.mark("Choose a building, then its target hex", async () => {
      await center.click()
      await details.getByRole("combobox", { name: "Building to construct" }).selectOptions("SHIPYARD")
      await free.click()
      await expect.element(draft.getByText("Draft", { exact: true })).toBeVisible()
      await yard.hover()
      await expect.element(draft).toHaveAttribute("aria-pressed", "true")
      await expect.element(details.getByRole("button", { name: "Submit construction" })).toBeEnabled()
      await expect.element(details.getByRole("combobox", { name: "Ship to build" })).not.toBeInTheDocument()
    })
    await page.mark("Switch editors and discard the first building's draft", async () => {
      await yard.click()
      await expect.element(free).toBeVisible()
      await details.getByRole("combobox", { name: "Ship to build" }).selectOptions("SCOUT")
      await free.click()
      await expect.element(details.getByRole("combobox", { name: "Building to construct" })).toHaveValue("")
    })
    await page.mark("Submit, inspect and cancel the reserved site", async () => {
      await details.getByRole("combobox", { name: "Building to construct" }).selectOptions("SHIPYARD")
      await details.getByRole("button", { name: "Submit construction" }).click()
      await expect.element(submitted.getByText("Planned", { exact: true })).toBeVisible()
      await expect.element(details.getByRole("combobox")).not.toBeInTheDocument()
      await submitted.click()
      await expect.element(details).toBeEmptyDOMElement()
      await submitted.click()
      await details.getByRole("button", { name: "Cancel construction" }).click()
      await expect.element(free).toHaveAttribute("aria-pressed", "true")
    })
  })

  it("should use the selected building's construction grants, identity and remaining capacity", async () => {
    const context = createPlayGameContextStub()
    const planet = observedPlanetStub({ area: 5, ownerPlayerId: context.playerView.player.id })
    const center = createBuildingStub({ planetId: planet.id })
    const second = createBuildingStub({ type: "TRADE_CENTER", planetId: planet.id, site: 1 })
    const buildings = [center, second]
    const facts = {
      gameId: context.playerView.gameId,
      playerId: context.playerView.player.id,
      turn: 1,
      balance: "100",
      planets: [planet],
      buildings,
      ships: [],
      items: [],
      bodies: [],
    }
    const reserved = {
      id: OrderIdSchema.parse("00000000-0000-4000-8000-000000000004"),
      gameId: facts.gameId,
      playerId: facts.playerId,
      turn: 1,
      payload: { type: "construction" as const, buildingId: center.id, buildingType: "SHIPYARD" as const, site: 2 },
    }
    const rules = planTurn(facts, [reserved], {
      ...BUILDING_DEFINITIONS,
      TRADE_CENTER: { ...BUILDING_DEFINITIONS.TRADE_CENTER, actions: [{ type: "construction", buildingTypes: ["MINE"] }] },
    })
    let submitted: Order | undefined
    await render(
      <PlayGameContextProvider {...context}>
        <PlanetSurface
          artwork={oceanicArt}
          planet={planet}
          buildings={buildings}
          planning={{
            rules,
            open: true,
            pending: false,
            error: undefined,
            turn: 1,
            submit: (order) => {
              submitted = order
            },
            cancel: () => {},
          }}
        />
      </PlayGameContextProvider>,
    )
    await page.mark("Inspect the second builder while the original command center has an order", async () => {
      await page.getByRole("button", { name: "Hex 2, Trade center" }).click()
      const controls = page.getByRole("region", { name: "Trade center construction" })
      await expect.element(controls.getByRole("option", { name: /Mine/ })).toBeInTheDocument()
      await expect.element(controls.getByRole("option", { name: /Shipyard/ })).not.toBeInTheDocument()
      await controls.getByRole("combobox").selectOptions("MINE")
      await page.getByRole("button", { name: "Hex 4, Empty" }).click()
      await controls.getByRole("button", { name: "Submit construction" }).click()
      expect(submitted).toStrictEqual({ type: "construction", buildingId: second.id, buildingType: "MINE", site: 3 })
    })
    await page.mark("Inspect the reserved site and its accepted order", async () => {
      await page.getByRole("button", { name: "Hex 3, Planned shipyard" }).click()
      await expect.element(page.getByRole("button", { name: "Cancel construction" })).toBeVisible()
      await expect.element(page.getByRole("combobox")).not.toBeInTheDocument()
    })
  })
})
