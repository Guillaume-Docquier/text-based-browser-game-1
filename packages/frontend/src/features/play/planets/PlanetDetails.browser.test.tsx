import { Assert } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PositiveInteger } from "shared/domain/PositiveInteger.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { ShipId } from "shared/domain/world/ships/ShipId.ts"
import { describe, expect, it } from "vitest"
import { type Locator, page, userEvent } from "vitest/browser"
import * as stories from "./PlanetDetails.stories.tsx"

const {
  Interactive,
  Depleted,
  CrowdedHangar,
  ForeignWarehouse,
  Claimable,
  Unclaimed,
  Unknown,
  Explored,
  SurveyedThisTurn,
  TradeCenter,
  Shipyard,
  Mine,
  LockedIn,
  CommittedConstruction,
} = composeStories(stories)
const terraId = stories.default.args.planet.id
const area = (number: number): Locator => page.getByRole("button", { name: `Area ${number}`, exact: true })

describe("Planet details", () => {
  it.each([
    { size: PlanetSize.SMALL, areaMin: 2, areaMax: 6, range: "2–6", possible: 4 },
    { size: PlanetSize.MEDIUM, areaMin: 8, areaMax: 11, range: "8–11", possible: 3 },
    { size: PlanetSize.LARGE, areaMin: 13, areaMax: 19, range: "13–19", possible: 6 },
  ])("should preview the public area range of an unknown $size planet", async ({ size, areaMin, areaMax, range, possible }) => {
    await page.viewport(1280, 900)
    const planet = Unknown.args.planet
    Assert.isDefined(planet)
    await Unknown.run({
      args: {
        ...Unknown.args,
        planet: { ...planet, size, areaMin: PositiveInteger.create(areaMin), areaMax: PositiveInteger.create(areaMax) },
      },
    })
    const attributes = page.getByRole("region", { name: "Planet attributes" })
    const surface = page.getByRole("region", { name: "Planet surface" })
    await page.mark("Read public attributes and check for hidden contents", async () => {
      await expect.element(page.getByRole("heading", { name: "Unknown planet" })).toBeVisible()
      await expect.element(attributes.getByText("45:86:15")).toBeVisible()
      await expect.element(attributes.getByText(range)).toBeVisible()
      await expect.element(page.getByText("Unknown owner")).toBeVisible()
      expect(attributes.getByText("Unknown", { exact: true }).all()).toHaveLength(4)
      await expect.element(page.getByRole("region", { name: "Buildings" }).getByText("Unknown")).toBeVisible()
      for (const name of ["Hangar", "Warehouse"]) {
        await expect.element(page.getByRole("region", { name }).getByText("?")).toBeVisible()
      }
    })
    await page.mark("Check the possible and guaranteed areas without inspection controls", async () => {
      expect(surface.getByRole("img", { name: /Guaranteed area/ }).all()).toHaveLength(areaMin)
      expect(surface.getByRole("img", { name: /Possible area/ }).all()).toHaveLength(possible)
      expect(surface.getByText("?", { exact: true }).all()).toHaveLength(areaMax)
      await expect.element(surface.getByRole("button", { name: /^Area / })).not.toBeInTheDocument()
    })
  })

  it("should allow inspection but no orders on the last observed surface", async () => {
    await page.viewport(1280, 900)
    await Explored.run()
    const details = page.getByRole("region", { name: "Area details" })
    const attributes = page.getByRole("region", { name: "Planet attributes" })
    await page.mark("Read the last observation and inspect the selected command center", async () => {
      await expect.element(page.getByRole("heading", { name: "Neris" })).toBeVisible()
      await expect.element(attributes.getByText("Last seen 8 turns ago")).toBeVisible()
      await expect.element(page.getByText("Owned by Nova")).toBeVisible()
      await expect.element(attributes.getByText("10", { exact: true })).toBeVisible()
      await expect.element(attributes.getByText("11 metal")).toBeVisible()
      await expect.element(attributes.getByText("+2 metal")).toBeVisible()
      expect(page.getByRole("button", { name: /^Area / }).all()).toHaveLength(10)
      await expect.element(details.getByRole("heading", { name: "Command center" })).toBeVisible()
      for (const name of ["Hangar", "Warehouse"]) {
        await expect.element(page.getByRole("region", { name }).getByText("?")).toBeVisible()
      }
    })
    await page.mark("Inspect a shipyard and an empty area", async () => {
      await area(2).click()
      await expect.element(details.getByRole("heading", { name: "Shipyard" })).toBeVisible()
      await expect.element(details.getByRole("combobox", { name: "Ship type" })).not.toBeInTheDocument()
      await area(3).click()
      await expect.element(details.getByText("Empty hex")).toBeVisible()
      await expect.element(details.getByRole("combobox", { name: "Building" })).not.toBeInTheDocument()
    })
  })

  it("should distinguish an unclaimed planet surveyed this turn from a visible planet", async () => {
    await SurveyedThisTurn.run()
    await expect.element(page.getByText("Surveyed this turn")).toBeVisible()
    await expect.element(page.getByText("Unclaimed")).toBeVisible()
    await expect.element(page.getByRole("region", { name: "Hangar" }).getByText("?")).toBeVisible()
    await expect.element(page.getByRole("region", { name: "Warehouse" }).getByText("?")).toBeVisible()
  })

  it("should scroll a tall ship preview inside the planet inspector without moving the surface", async () => {
    await page.viewport(1280, 640)
    await Shipyard.run()
    const details = page.getByRole("region", { name: "Area details" })
    const surface = page.getByRole("region", { name: "Planet surface" })
    const before = surface.element().getBoundingClientRect()
    const picker = details.getByRole("combobox", { name: "Ship type" })
    await picker.click()
    await page.getByRole("option", { name: "Colony ship" }).click()
    const build = details.getByRole("button", { name: /^Build colony ship/ })
    const bottom = (): number => build.element().getBoundingClientRect().bottom
    expect(bottom()).toBeGreaterThan(before.bottom)
    await userEvent.wheel(picker, { delta: { y: 500 } })
    await expect.poll(bottom).toBeLessThan(before.bottom)
    expect(details.element().getBoundingClientRect().bottom).toBe(before.bottom)
    expect(surface.element().getBoundingClientRect().top).toBe(before.top)
  })

  it("should scroll the ships independently of the Hangar and Warehouse headings", async () => {
    await page.viewport(1500, 880)
    await CrowdedHangar.run()
    const hangar = page.getByRole("region", { name: "Hangar" })
    const heading = hangar.getByRole("heading", { name: "Hangar" })
    const warehouse = page.getByRole("heading", { name: "Warehouse" })
    const scout = hangar.getByRole("button", { name: "Scout Mira" }).first()
    const colony = hangar.getByRole("button", { name: "Colony ship Mira" })
    const headingTop = heading.element().getBoundingClientRect().top
    const warehouseTop = warehouse.element().getBoundingClientRect().top

    await page.mark("Scroll to the seventh ship", async () => {
      expect(colony.element().getBoundingClientRect().bottom).toBeGreaterThan(hangar.element().getBoundingClientRect().bottom)
      await userEvent.wheel(scout, { delta: { y: 500 } })
      await expect
        .poll(() => colony.element().getBoundingClientRect().bottom)
        .toBeLessThanOrEqual(hangar.element().getBoundingClientRect().bottom)
      expect(heading.element().getBoundingClientRect().top).toBe(headingTop)
      expect(warehouse.element().getBoundingClientRect().top).toBe(warehouseTop)
    })
    await page.mark("Select the ship on the last row", async () => {
      await colony.click()
      await expect.element(colony).toHaveAttribute("aria-pressed", "true")
      await expect.element(page.getByRole("button", { name: "Move", exact: true })).toBeEnabled()
      await expect.element(page.getByRole("button", { name: "Claim planet", exact: true })).toBeDisabled()
    })
  })

  it("should share selection between the Hangar and the surface without changing a pinned draft on hover", async () => {
    await page.viewport(1200, 850)
    await Interactive.run()
    const transport = page.getByRole("button", { name: "Transport Mira" })
    const scouts = page.getByRole("button", { name: "Scout Mira" })
    const details = page.getByRole("region", { name: "Ship details" })
    const back = page.getByRole("button", { name: "System", exact: true })
    await page.mark("Preview a transport and leave the Hangar", async () => {
      await transport.hover()
      await expect.element(details.getByRole("heading", { name: "Transport" })).toBeVisible()
      const surface = page.getByRole("region", { name: "Planet surface" })
      expect(details.element().getBoundingClientRect().height).toBe(surface.element().getBoundingClientRect().height)
      await expect.element(details.getByText("You")).toBeVisible()
      await expect.element(details.getByRole("definition").nth(0)).toHaveTextContent("4")
      await expect.element(details.getByRole("definition").nth(1)).toHaveTextContent("64")
      await expect.element(details.getByRole("definition").nth(2)).toHaveTextContent("0 / 4")
      await back.hover()
      await expect.element(details).not.toBeInTheDocument()
    })
    await page.mark("Keep the draft while hovering over a ship", async () => {
      await area(3).click()
      await page.getByRole("combobox", { name: "Building" }).click()
      await page.getByRole("option", { name: "Mine" }).click()
      await transport.hover()
      await expect.element(area(3)).toHaveAccessibleDescription("Mine, draft construction")
      await expect.element(page.getByRole("button", { name: /Build mine/ })).toBeEnabled()
    })
    await page.mark("Pin one scout, hover a building, then select the other scout", async () => {
      await scouts.first().click()
      await area(1).hover()
      await expect.element(area(3)).toHaveAccessibleDescription("Empty area")
      await expect.element(details.getByRole("heading", { name: "Scout" })).toBeVisible()
      await expect.element(details.getByText("0 / 1")).toBeVisible()
      await expect.element(details.getByRole("button", { name: "Move", exact: true })).toHaveAttribute("aria-expanded", "false")
      await scouts.last().click()
      await expect.element(scouts.first()).toHaveAttribute("aria-pressed", "false")
      await expect.element(scouts.last()).toHaveAttribute("aria-pressed", "true")
      await scouts.last().click()
      await expect.element(details).not.toBeInTheDocument()
    })
    await page.mark("Transfer the selection back to a building", async () => {
      await transport.click()
      await area(1).click()
      await expect.element(transport).toHaveAttribute("aria-pressed", "false")
      await expect.element(page.getByRole("heading", { name: "Command center" })).toBeVisible()
    })
  })

  it("should preview, pin and release individual Warehouse resources in the shared details pane", async () => {
    await page.viewport(1440, 900)
    await Interactive.run({ args: { ...Interactive.args, metal: 2 } })
    const warehouse = page.getByRole("region", { name: "Warehouse" })
    const tiles = warehouse.getByRole("button", { name: "Metal" })
    const details = page.getByRole("region", { name: "Resource details" })
    const metal = details.getByRole("heading", { name: "Metal" })
    const transport = page.getByRole("button", { name: "Transport Mira" })

    await page.mark("Preview Metal until the pointer leaves the tile", async () => {
      await warehouse.getByRole("heading").hover()
      await tiles.first().hover()
      await expect.element(metal).toBeVisible()
      await expect.element(tiles.first()).toHaveAttribute("aria-pressed", "false")
      await warehouse.getByRole("heading").hover()
      await expect.element(details).not.toBeInTheDocument()
    })
    await page.mark("Keep the selected resource while hovering over a ship and a hex", async () => {
      await tiles.first().click()
      await transport.hover()
      await expect.element(metal).toBeVisible()
      await area(1).hover()
      await expect.element(metal).toBeVisible()
      await expect.element(tiles.first()).toHaveAttribute("aria-pressed", "true")
    })
    await page.mark("Select the other unit of Metal and click it again to clear the pane", async () => {
      await tiles.last().click()
      await expect.element(tiles.first()).toHaveAttribute("aria-pressed", "false")
      await expect.element(tiles.last()).toHaveAttribute("aria-pressed", "true")
      await expect.element(metal).toBeVisible()
      await tiles.last().click()
      await expect.element(tiles.last()).toHaveAttribute("aria-pressed", "false")
      await expect.element(details).not.toBeInTheDocument()
    })
    await page.mark("Transfer selection from a ship to Metal and then to the surface", async () => {
      await transport.click()
      await tiles.first().hover()
      await expect.element(page.getByRole("heading", { name: "Transport" })).toBeVisible()
      await tiles.first().click()
      await expect.element(transport).toHaveAttribute("aria-pressed", "false")
      await expect.element(metal).toBeVisible()
      await area(1).click()
      await tiles.last().hover()
      await expect.element(tiles.first()).toHaveAttribute("aria-pressed", "false")
      await expect.element(page.getByRole("heading", { name: "Command center" })).toBeVisible()
    })
  })

  it("should show a trade center's income", async () => {
    await TradeCenter.run()
    const details = page.getByRole("region", { name: "Area details" })
    await page.mark("Read the selected trade center's income", async () => {
      await expect.element(details.getByRole("heading", { name: "Trade center" })).toBeVisible()
      await expect.element(details.getByRole("listitem")).toHaveTextContent("Income+$5 per turn")
    })
  })

  it("should describe a shipyard without offering ship orders before construction finishes", async () => {
    await Interactive.run()
    const details = page.getByRole("region", { name: "Area details" })
    const ability = details.getByRole("listitem")
    const picker = details.getByRole("combobox", { name: "Ship type" })
    await page.mark("Inspect the shipyard before submitting construction", async () => {
      await area(3).click()
      await details.getByRole("combobox", { name: "Building" }).click()
      await page.getByRole("option", { name: "Shipyard" }).click()
      await expect.element(ability).toHaveTextContent("Ship production1 per turn")
      await expect.element(picker).not.toBeInTheDocument()
    })
    await page.mark("Check the committed shipyard", async () => {
      await details.getByRole("button", { name: /Build shipyard/ }).click()
      await expect.element(details.getByRole("button", { name: "Cancel construction" })).toBeEnabled()
      await expect.element(ability).toHaveTextContent("Ship production1 per turn")
      await expect.element(picker).not.toBeInTheDocument()
    })
  })

  it("should describe another player's shipyard and ship without offering orders", async () => {
    await ForeignWarehouse.run({
      args: { ...ForeignWarehouse.args, buildings: [createBuildingStub({ planetId: terraId, area: 2, type: BuildingType.SHIPYARD })] },
    })
    await page.mark("Inspect the shipyard", async () => {
      await area(2).click()
      const details = page.getByRole("region", { name: "Area details" })
      await expect.element(details.getByRole("listitem")).toHaveTextContent("Ship production1 per turn")
      await expect.element(details.getByRole("combobox")).not.toBeInTheDocument()
    })
    await page.mark("Inspect the transport", async () => {
      await page.getByRole("button", { name: "Transport Nova" }).click()
      const details = page.getByRole("region", { name: "Ship details" })
      await expect.element(details.getByText("2 LY/turn")).toBeVisible()
      await expect.element(details.getByRole("button", { name: "Move", exact: true })).not.toBeInTheDocument()
    })
  })

  it("should replace a ship draft and clear it when leaving the Shipyard", async () => {
    await Shipyard.run({ args: { ...Shipyard.args, credits: 25, committed: true } })
    const balance = page.getByRole("meter", { name: "Available credits" })
    const select = page.getByRole("combobox", { name: "Ship type" })
    const submit = page.getByRole("button", { name: /^Build / })
    await page.mark("Choose a Scout, then spend all remaining credits on a Transport", async () => {
      await expect.element(submit).not.toBeInTheDocument()
      await select.click()
      for (const [name, price] of [
        ["Scout", 10],
        ["Transport", 20],
        ["Colony ship", 50],
      ] as const) {
        await expect.element(page.getByRole("option", { name }).getByText(`$${price}`, { exact: true })).toBeVisible()
      }
      await page.getByRole("option", { name: "Scout" }).click()
      await expect.element(page.getByText("4 LY/turn")).toBeVisible()
      await expect.element(page.getByText("-10", { exact: true })).toBeVisible()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "20 of 25 credits available, 10 drafted")
      await select.click()
      await page.getByRole("option", { name: "Transport" }).click()
      const details = page.getByRole("region", { name: "Area details" })
      await expect.poll(() => details.element().textContent).toContain("Cargo space4")
      await expect.element(details.getByText("1.5 LY")).toBeVisible()
      await expect.element(details.getByText("2 LY/turn")).toBeVisible()
      await expect.element(area(2)).toHaveAccessibleDescription("Shipyard, Transport build draft")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "20 of 25 credits available, 20 drafted")
      await expect.element(submit).toBeEnabled()
    })
    await page.mark("Choose an unaffordable ship, then leave an affordable draft", async () => {
      await select.click()
      await page.getByRole("option", { name: "Colony ship" }).click()
      await expect.element(area(2).getByText("Colony ship")).toBeVisible()
      await expect.element(page.getByText("Consumes this ship")).toBeVisible()
      await expect.element(page.getByRole("button", { name: "Claim planet", exact: true })).not.toBeInTheDocument()
      await expect.element(area(2)).toHaveAccessibleDescription("Shipyard, Colony ship build draft")
      await expect.element(page.getByRole("alert")).toHaveTextContent("Not enough available credits.")
      await expect.element(submit).toBeDisabled()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "20 of 25 credits available")
      await select.click()
      await page.getByRole("option", { name: "Scout" }).click()
      await area(2).click()
      await expect.element(area(2)).toHaveAccessibleDescription("Shipyard")
      await expect.element(page.getByText("-10", { exact: true })).not.toBeInTheDocument()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "20 of 25 credits available")
    })
  })

  it.each([
    ["Scout", 10],
    ["Transport", 20],
    ["Colony ship", 50],
  ] as const)("should reserve and release the exact cost of a %s", async (name, cost) => {
    const balance = page.getByRole("meter", { name: "Available credits" })
    const select = page.getByRole("combobox", { name: "Ship type" })
    const submit = page.getByRole("button", { name: /^Build / })
    const details = page.getByRole("region", { name: "Area details" })
    await page.mark("Try to build with one credit missing", async () => {
      await Shipyard.run({ args: { ...Shipyard.args, credits: cost - 1 } })
      await select.click()
      await page.getByRole("option", { name }).click()
      await expect.element(submit).toHaveAccessibleName(`Build ${name.toLowerCase()} $${cost}`)
      await expect.element(page.getByRole("alert")).toHaveTextContent("Not enough available credits.")
      await expect.element(submit).toBeDisabled()
    })
    await page.mark("Spend the exact balance and reopen the Shipyard", async () => {
      await Shipyard.run({ args: { ...Shipyard.args, credits: cost } })
      await select.click()
      await page.getByRole("option", { name }).click()
      await expect.element(area(2).getByText(name)).toBeVisible()
      await expect.element(area(2)).toHaveAccessibleDescription(`Shipyard, ${name} build draft`)
      await submit.click()
      await balance.hover()
      await expect.element(balance).toHaveAttribute("aria-valuetext", `0 of ${cost} credits available`)
      await area(1).click()
      await expect.element(area(2).getByText(name)).toBeVisible()
      await expect.element(area(2)).toHaveAccessibleDescription(`Shipyard, ${name} build committed`)
      await area(2).click()
      await expect.element(details.getByRole("heading", { name, exact: true })).toBeVisible()
      await expect.element(details.getByText(`${cost} credits`)).toBeVisible()
      await expect.element(select).not.toBeInTheDocument()
    })
    await page.mark("Cancel and use the Shipyard again", async () => {
      const cancel = page.getByRole("button", { name: "Cancel build order" })
      await cancel.hover()
      await expect.element(balance).toHaveAttribute("aria-valuetext", `0 of ${cost} credits available, ${cost} refunded`)
      await cancel.click()
      await expect.element(area(2).getByText(name)).not.toBeInTheDocument()
      await expect.element(area(2)).toHaveAccessibleDescription("Shipyard")
      await expect.element(balance).toHaveAttribute("aria-valuetext", `${cost} of ${cost} credits available`)
      await expect.element(select).toBeEnabled()
      await expect.element(submit).not.toBeInTheDocument()
    })
  })

  it("should show each committed ship at its own Shipyard while another area is selected", async () => {
    await Interactive.run({
      args: {
        ...Interactive.args,
        buildings: [
          createBuildingStub({ planetId: terraId, area: 1, type: BuildingType.COMMAND_CENTER }),
          ...[3, 5, 7].map((site) => createBuildingStub({ planetId: terraId, area: site, type: BuildingType.SHIPYARD })),
        ],
      },
    })
    await page.mark("Order different ships at two of the three Shipyards", async () => {
      for (const [site, ship] of [
        [3, "Colony ship"],
        [7, "Transport"],
      ] as const) {
        await area(site).click()
        await page.getByRole("combobox", { name: "Ship type" }).click()
        await page.getByRole("option", { name: ship }).click()
        await page.getByRole("button", { name: /^Build / }).click()
      }
    })
    await page.mark("Read the planet surface from the Command center", async () => {
      await area(1).click()
      await expect.element(area(3)).toHaveTextContent("Colony ship")
      await expect.element(area(7)).toHaveTextContent("Transport")
      await expect.element(area(5)).toHaveAccessibleDescription("Shipyard")
    })
  })

  it("should disable ship selection while locked in", async () => {
    await Shipyard.run({ args: { ...Shipyard.args, locked: true } })
    await expect.element(page.getByRole("combobox", { name: "Ship type" })).toBeDisabled()
    await expect.element(page.getByRole("button", { name: /^Build / })).not.toBeInTheDocument()
  })

  it("should cap production while showing the full rate of each Mine", async () => {
    await Mine.run()
    const details = page.getByRole("region", { name: "Area details" })
    await expect.element(details.getByRole("heading", { name: "Mine" })).toBeVisible()
    await expect.element(details.getByText("A drill site for metal ore.")).toBeVisible()
    await expect.element(details.getByRole("list")).toHaveTextContent("Metal extraction4 per turn")
    await expect.element(page.getByText("+2 metal")).toBeVisible()
    await expect.element(page.getByText("+10 credits")).toBeVisible()
    await area(5).click()
    await expect.element(details.getByRole("list")).toHaveTextContent("Metal extraction4 per turn")
    expect(page.getByRole("button", { name: "Metal", exact: true }).all()).toHaveLength(18)
  })

  it("should retain density when depleted and scroll the Warehouse independently", async () => {
    await page.viewport(1280, 900)
    await Depleted.run()
    const warehouse = page.getByRole("region", { name: "Warehouse" })
    const tiles = warehouse.getByRole("button", { name: "Metal" })
    const heading = warehouse.getByRole("heading")
    const top = heading.element().getBoundingClientRect().top
    await page.mark("Inspect the exhausted deposit and the next extraction", async () => {
      const attributes = page.getByRole("region", { name: "Planet attributes" })
      await expect.element(attributes.getByText("4", { exact: true })).toBeVisible()
      expect(attributes.getByText("0 metal", { exact: true }).all()).toHaveLength(2)
    })
    await page.mark("Read the final row of metal without moving the Warehouse heading", async () => {
      expect(tiles.all()).toHaveLength(80)
      expect(tiles.last().element().getBoundingClientRect().bottom).toBeGreaterThan(warehouse.element().getBoundingClientRect().bottom)
      await userEvent.wheel(tiles.first(), { delta: { y: 900 } })
      await expect
        .poll(() => tiles.last().element().getBoundingClientRect().bottom)
        .toBeLessThanOrEqual(warehouse.element().getBoundingClientRect().bottom)
      expect(heading.element().getBoundingClientRect().top).toBe(top)
    })
  })

  it("should number the surface clockwise", async () => {
    await Interactive.run()
    await page.mark("Inspect the planet and its surface sites", async () => {
      await expect.element(page.getByText("Owned by Mira")).toBeVisible()
      await expect.element(page.getByRole("region", { name: "Planet attributes" }).getByText("8", { exact: true })).toBeVisible()
      await expect.element(page.getByText("1240 metal")).toBeVisible()
      const columns = [
        [18, 17, 16],
        [19, 7, 6, 15],
        [8, 2, 1, 5, 14],
        [9, 3, 4, 13],
        [10, 11, 12],
      ]
      await expect.element(area(1)).toHaveAccessibleDescription("Command center")
      await expect.element(area(2)).toHaveTextContent("+")
      const center = area(1).element().getBoundingClientRect()
      const step = center.y - area(2).element().getBoundingClientRect().y
      expect(step).toBeGreaterThan(0)
      for (const [x, column] of columns.entries()) {
        for (const [y, number] of column.entries()) {
          const site = area(number)

          const rect = site.element().getBoundingClientRect()
          expect((rect.x - center.x) / step).toBeCloseTo(((x - 2) * Math.sqrt(3)) / 2, 1)
          expect((rect.y - center.y) / step).toBeCloseTo(y - (column.length - 1) / 2, 1)
        }
      }
    })
  })

  it("should preview hovered areas until a click pins the details", async () => {
    await Interactive.run()
    const details = page.getByRole("region", { name: "Area details" })
    const back = page.getByRole("button", { name: "System", exact: true })
    await page.mark("Preview two areas without pinning either", async () => {
      await back.hover()
      await expect.poll(() => details.element().textContent).toBe("")
      await area(3).hover()
      await expect.element(details).toHaveAccessibleDescription("Area 3")
      await expect.element(details.getByText("Empty hex")).toBeVisible()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "false")
      await area(1).hover()
      await expect.element(details).toHaveAccessibleDescription("Area 1")
      await back.hover()
      await expect.poll(() => details.element().textContent).toBe("")
    })
    await page.mark("Select Area 3 and hover over Area 1", async () => {
      await area(3).click()
      await back.hover()
      await expect.element(details).toHaveAccessibleDescription("Area 3")
      await area(1).hover()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "true")
      await expect.element(details).toHaveAccessibleDescription("Area 3")
      await expect.element(details.getByText("Empty hex")).toBeVisible()
    })
    await page.mark("Move the selection and then clear it", async () => {
      const buildingImage = area(1).getByAltText("").element()
      const widthBeforeClick = buildingImage.getBoundingClientRect().width
      await area(1).click()
      await expect.element(area(3)).toHaveAttribute("aria-pressed", "false")
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "true")
      expect(buildingImage.getBoundingClientRect().width).toBe(widthBeforeClick)
      await expect.element(details).toHaveAccessibleDescription("Area 1")
      await expect.element(details.getByText("Command center")).toBeVisible()
      await expect.element(details.getByText("Planetary headquarters.")).toBeVisible()
      await expect.element(details.getByRole("listitem")).toHaveTextContent("Construction capacity+1")
      await area(1).click()
      await expect.element(area(1)).toHaveAttribute("aria-pressed", "false")
      await expect.poll(() => details.element().textContent).toBe("")
      await area(2).hover()
      await expect.element(details).toHaveAccessibleDescription("Area 2")
    })
  })

  it("should preview every building, show only affordable costs in the balance and clear drafts on leaving", async () => {
    await Interactive.run({
      args: {
        ...Interactive.args,
        credits: 12,
        committed: true,
        buildings: [
          createBuildingStub({ planetId: terraId, area: 1, type: BuildingType.COMMAND_CENTER }),
          createBuildingStub({ planetId: terraId, area: 2, type: BuildingType.COMMAND_CENTER }),
        ],
      },
    })
    const balance = page.getByRole("meter", { name: "Available credits" })
    const select = page.getByRole("combobox", { name: "Building" })
    const submit = page.getByRole("button", { name: /^Build / })
    await page.mark("Draft a mine with the exact credits available", async () => {
      await area(4).click()
      await expect.element(select.getByText("Empty hex")).toBeVisible()
      await expect.element(select.getByText("Select a building")).toBeVisible()
      await select.click()
      for (const [name, price] of [
        ["Command center", 9],
        ["Trade center", 5],
        ["Shipyard", 10],
        ["Mine", 7],
        ["Refinery", 12],
      ] as const) {
        await expect.element(page.getByRole("option", { name }).getByText(`$${price}`, { exact: true })).toBeVisible()
      }
      await page.getByRole("option", { name: "Mine" }).click()
      await expect.element(submit).toHaveAccessibleName("Build mine $7")
      await expect.element(page.getByRole("list", { name: "Building traits" })).toHaveTextContent("Metal extraction8 per turn")
      await expect.element(area(4)).toHaveAccessibleDescription("Mine, draft construction")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "7 of 12 credits available, 7 drafted")
      await expect.element(page.getByText("1 / 2 used")).toBeVisible()
      await expect.element(submit).toBeEnabled()
    })
    await page.mark("Choose a more expensive building", async () => {
      await select.click()
      await page.getByRole("option", { name: "Refinery" }).click()
      await expect.element(submit).toHaveAccessibleName("Build refinery $12")
      await expect.element(page.getByRole("list", { name: "Building traits" })).not.toBeInTheDocument()
      await expect.element(page.getByRole("alert")).toHaveTextContent("Not enough available credits.")
      await expect.element(area(4)).toHaveAccessibleDescription("Refinery, draft construction")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "7 of 12 credits available")
      await expect.element(submit).toBeDisabled()
    })
    await page.mark("Move to another area with an affordable draft", async () => {
      await select.click()
      await page.getByRole("option", { name: "Trade center" }).click()
      await expect.element(area(4)).toHaveAccessibleDescription("Trade center, draft construction")
      await area(5).click()
      await expect.element(area(4)).toHaveAccessibleDescription("Empty area")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "7 of 12 credits available")
      await expect.element(submit).not.toBeInTheDocument()
    })
  })

  it("should preview the committed construction refund only while hovering or focusing Cancel", async () => {
    await CommittedConstruction.run()
    const balance = page.getByRole("meter", { name: "Available credits" })
    const cancel = page.getByRole("button", { name: "Cancel construction" })
    const refund = page.getByText("+5", { exact: true })
    await page.mark("Hover without releasing the committed credits", async () => {
      await balance.hover()
      await expect.element(refund).not.toBeInTheDocument()
      await cancel.hover()
      await expect.element(refund).toBeVisible()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "95 of 100 credits available, 5 refunded")
    })
    await page.mark("Leave the button without canceling", async () => {
      await balance.hover()
      await expect.element(refund).not.toBeInTheDocument()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "95 of 100 credits available")
    })
    await page.mark("Focus the button and cancel with the keyboard", async () => {
      cancel.element().focus()
      await expect.element(refund).toBeVisible()
      await userEvent.keyboard("{Enter}")
      await expect.element(refund).not.toBeInTheDocument()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    })
  })

  it("should reserve capacity only for committed construction and release it on cancellation", async () => {
    await Interactive.run()
    const select = page.getByRole("combobox", { name: "Building" })
    const submit = page.getByRole("button", { name: /^Build / })
    await page.mark("Commit a command center without immediately gaining its capacity", async () => {
      await area(3).click()
      await select.click()
      await page.getByRole("option", { name: "Command center" }).click()
      await submit.click()
      await expect.element(page.getByText("1 / 1 used")).toBeVisible()
      await expect.element(page.getByText("9 credits")).toBeVisible()
      await area(4).click()
      await expect.element(page.getByRole("alert")).toHaveTextContent("You have used all construction capacity on this planet.")
      await expect.element(select).toBeDisabled()
      await expect.element(submit).not.toBeInTheDocument()
    })
    await page.mark("Cancel and choose a new site", async () => {
      await area(3).click()
      await page.getByRole("button", { name: "Cancel construction" }).click()
      await expect.element(page.getByText("0 / 1 used")).toBeVisible()
      await area(4).click()
      await expect.element(select).toBeEnabled()
    })
  })

  it("should prevent locked-in players from canceling or drafting orders", async () => {
    await LockedIn.run()
    await expect.element(page.getByRole("button", { name: "Cancel construction" })).toBeDisabled()
    await Interactive.run({ args: { ...Interactive.args, locked: true } })
    await area(4).click()
    await expect.element(page.getByText("0 / 1 used")).toBeVisible()
    await expect.element(page.getByRole("combobox", { name: "Building" })).toBeDisabled()
    await expect.element(page.getByRole("button", { name: /^Build / })).not.toBeInTheDocument()
  })

  it("should leave empty areas blank on another player's planet", async () => {
    const otherPlayer = createPlayerStub({ alias: "Alex" })
    await Interactive.run({
      args: {
        ...Interactive.args,
        planet: { ...stories.default.args.planet, ownerPlayerId: otherPlayer.id },
        ownerName: otherPlayer.alias,
      },
    })
    await expect.element(area(2)).toHaveAccessibleDescription("Empty area")
    await expect.element(area(2)).not.toHaveTextContent("+")
  })

  it("should omit production and income on a planet without buildings", async () => {
    await Unclaimed.run()
    await expect.element(page.getByRole("region", { name: "Planet attributes" }).getByText("2", { exact: true })).toBeVisible()
    await expect.element(page.getByText("Unclaimed")).toBeVisible()
    await expect.element(page.getByText("Metal production")).not.toBeInTheDocument()
    await expect.element(page.getByText("Income")).not.toBeInTheDocument()
    await expect.element(page.getByText("0 metal")).toBeVisible()
    await expect.element(area(1)).toHaveAccessibleDescription("Empty area")
    await expect.element(area(1)).not.toHaveTextContent("+")
    expect(page.getByRole("button", { name: /^Area / }).all()).toHaveLength(2)
  })

  it("should discard the previous editor and restore actions after canceling a claim", async () => {
    await page.viewport(1280, 900)
    await Claimable.run()
    const ship = page.getByRole("button", { name: /Colony ship Mira/ })
    const details = page.getByRole("region", { name: "Ship details" })
    const move = details.getByRole("button", { name: "Move", exact: true })
    const claim = details.getByRole("button", { name: "Claim planet", exact: true })
    const destination = details.getByRole("combobox", { name: "Destination" })
    const submit = details.getByRole("button", { name: "Submit claim" })
    const description = details.getByText("Consume this colony ship to claim the planet.")
    const balance = page.getByRole("meter")

    await page.mark("Draft a move and switch to claiming this planet", async () => {
      await ship.click()
      await expect.element(move).toHaveAttribute("aria-expanded", "false")
      await expect.element(claim).toHaveAttribute("aria-expanded", "false")
      await move.click()
      await destination.fill("56:95:04")
      await userEvent.keyboard("{Escape}")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 13 drafted")
      await claim.click()
      await expect.element(claim).toHaveAttribute("aria-expanded", "true")
      await expect.element(ship).toHaveAccessibleName("Colony ship Mira Claim")
      await expect.element(area(1)).toHaveAccessibleDescription("Command center, draft claim")
      await expect.element(area(1).getByAltText("")).toHaveStyle({ opacity: "0.75" })
      await expect.element(move).toHaveAttribute("aria-expanded", "false")
      await expect.element(destination).not.toBeInTheDocument()
      await expect.element(description).toBeVisible()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    })

    await page.mark("Return to an empty move, then submit a claim", async () => {
      await move.click()
      await expect.element(destination).toHaveValue("")
      await expect.element(submit).not.toBeInTheDocument()
      await expect.element(ship).toHaveAccessibleName("Colony ship Mira")
      await expect.element(area(1)).toHaveAccessibleDescription("Empty area")
      await claim.click()
      await submit.click()
      await expect.element(details.getByRole("heading", { name: "Claim order" })).toBeVisible()
      await expect.element(ship).toHaveAccessibleName("Colony ship Mira Claim")
      await expect.element(area(1)).toHaveAccessibleDescription("Command center, committed claim")
      await expect.element(area(1).getByAltText("")).toHaveStyle({ opacity: "1" })
      const attributes = page.getByRole("region", { name: "Planet attributes" })
      await expect.element(page.getByText("Unclaimed")).toBeVisible()
      await expect.element(attributes.getByText("0", { exact: true })).toBeVisible()
      await expect.element(description).toBeVisible()
      await expect.element(details.getByRole("button", { name: "Move", exact: true })).not.toBeInTheDocument()
      await expect.element(submit).not.toBeInTheDocument()
    })

    await page.mark("Cancel the claim and give the ship a move order", async () => {
      await details.getByRole("button", { name: "Cancel claim" }).click()
      await expect.element(claim).toHaveAttribute("aria-expanded", "false")
      await expect.element(description).not.toBeInTheDocument()
      await expect.element(ship).toHaveAccessibleName("Colony ship Mira")
      await expect.element(area(1)).toHaveAccessibleDescription("Empty area")
      await move.click()
      await destination.fill("56:95:04")
      await userEvent.keyboard("{Escape}")
      await details.getByRole("button", { name: "Submit move" }).click()
      await expect.element(details.getByRole("heading", { name: "Move order" })).toBeVisible()
      await expect.element(claim).not.toBeInTheDocument()
      await expect.element(details.getByText("Juno (56:95:04)")).toBeVisible()
    })
  })

  it("should keep the committed claim on the surface when another ship claims the same planet", async () => {
    await page.viewport(1280, 900)
    const colony = Claimable.args.ships?.[0]
    Assert.isDefined(colony)
    const second = { ...colony, id: ShipId.create() }
    await Claimable.run({ args: { ...Claimable.args, ships: [colony, second] } })
    const ships = page.getByRole("button", { name: /Colony ship Mira/ })
    const claim = page.getByRole("button", { name: "Claim planet", exact: true })
    const submit = page.getByRole("button", { name: "Submit claim" })
    await page.mark("Submit the second ship's claim and draft the first ship's claim", async () => {
      await ships.last().click()
      await claim.click()
      await submit.click()
      await ships.first().click()
      await claim.click()
      await expect.element(area(1)).toHaveAccessibleDescription("Command center, committed claim")
      await expect.element(ships.first()).toHaveAccessibleName("Colony ship Mira Claim")
      await expect.element(ships.last()).toHaveAccessibleName("Colony ship Mira Claim")
    })
    await page.mark("Submit and cancel the first ship's claim", async () => {
      await submit.click()
      await page.getByRole("button", { name: "Cancel claim" }).click()
      await expect.element(ships.first()).toHaveAccessibleName("Colony ship Mira")
      await expect.element(ships.last()).toHaveAccessibleName("Colony ship Mira Claim")
      await expect.element(area(1)).toHaveAccessibleDescription("Command center, committed claim")
    })
  })

  it("should preview, commit and cancel a private move without leaving the Hangar", async () => {
    await page.viewport(1280, 900)
    await Interactive.run()
    const ship = page.getByRole("button", { name: /Transport Mira/ })
    const field = page.getByRole("combobox", { name: "Destination" })
    const submit = page.getByRole("button", { name: "Submit move" })
    const balance = page.getByRole("meter")
    await page.mark("Select the ship before choosing a destination", async () => {
      await ship.hover()
      await expect.element(field).not.toBeInTheDocument()
      await ship.click()
      await page.getByRole("button", { name: "Move", exact: true }).click()
      await expect.element(page.getByText("— LY")).toBeVisible()
      await expect.element(page.getByText("— turns")).toBeVisible()
      await expect.element(page.getByText("— credits")).toBeVisible()
      await expect.element(submit).toBeDisabled()
      const top = submit.element().getBoundingClientRect().top
      await field.fill("01:02:01")
      await userEvent.keyboard("{Escape}")
      await expect.element(submit).toBeDisabled()
      await field.fill("01:02:00")
      await userEvent.keyboard("{Escape}")
      await expect.element(page.getByText("0.00 LY")).toBeVisible()
      expect(submit.element().getBoundingClientRect().top).toBe(top)
      await expect.element(page.getByText("1 turn", { exact: true })).toBeVisible()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 1 drafted")
      await field.fill("")
      await userEvent.keyboard("{Escape}")
      await expect.element(page.getByText("— LY")).toBeVisible()
      await expect.element(page.getByText("— turns")).toBeVisible()
      await expect.element(page.getByText("— credits")).toBeVisible()
      await expect.element(submit).toBeDisabled()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
      await field.fill("Jun")
      await page.getByRole("option", { name: "Juno (56:95:04)" }).click()
    })
    await page.mark("Commit the displayed cost and dismiss the card", async () => {
      await expect.element(page.getByText("2.50 LY")).toBeVisible()
      await expect.element(page.getByText("2 turns")).toBeVisible()
      await expect.element(page.getByText("13 credits")).toBeVisible()
      await expect.element(ship.getByText("→ Juno")).toBeVisible()
      await submit.click()
      await balance.hover()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "87 of 100 credits available")
      await ship.click()
      await expect.element(ship.getByText("→ Juno")).toBeVisible()
      await expect.element(page.getByRole("button", { name: "Cancel move" })).not.toBeInTheDocument()
    })
    await page.mark("Reopen and cancel the committed move", async () => {
      await ship.click()
      const cancel = page.getByRole("button", { name: "Cancel move" })
      await cancel.hover()
      await expect.element(balance).toHaveAttribute("aria-valuetext", "87 of 100 credits available, 13 refunded")
      await cancel.click()
      await page.getByRole("button", { name: "Move", exact: true }).click()
      await expect.element(field).toHaveValue("")
      await expect.element(balance).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
      await expect.element(ship.getByText("→ Juno")).not.toBeInTheDocument()
    })
  })
})
