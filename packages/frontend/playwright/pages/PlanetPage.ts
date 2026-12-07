import type { Locator, Page } from "@playwright/test"
import type { ItemId } from "shared/domain/world/Item.ts"
import type { GalaxyPage } from "./GalaxyPage.ts"
import { GamePage } from "./GamePage.ts"
import { ShipsPage } from "./ShipsPage.ts"

type SurfaceBuilding = "Command center" | "Trade center" | "Shipyard" | "Refinery" | "Mine"
type SurfaceSiteName = `Hex ${number}, ${"Empty" | SurfaceBuilding | `${"Draft" | "Planned"} ${Lowercase<SurfaceBuilding>}`}`
type ClaimSite = `Hex 1, ${"Draft" | "Planned"} command center if claim succeeds`
type ShipFact = "Owner" | "Location" | "Type" | "Thrust" | "Empty mass" | "Cargo capacity" | "Current speed" | "Cargo"
type PlanetAttribute =
  | "Coordinates"
  | "Observation"
  | "Owner"
  | "Draft owner if claim succeeds"
  | "Planned owner if claim succeeds"
  | "Biome"
  | "Size"
  | "Area"
  | "Metal production per mine per turn"
  | "Remaining metal deposit"

export class PlanetPage extends GamePage {
  public static readonly urlPattern = new URLPattern({ pathname: "/games/:gameId/play/planet/:planetId" })
  public readonly heading: Locator
  private readonly details: Locator

  public async openInTab(tab: Page): Promise<PlanetPage> {
    await tab.goto(this.page.url())
    return new PlanetPage(tab)
  }

  public async moveHere(): Promise<ShipsPage> {
    await this.page.getByRole("link", { name: "Move here", exact: true }).click()
    return new ShipsPage(this.page)
  }

  public async moveSelectedShip(name = "Transport T-01"): Promise<ShipsPage> {
    await this.inspectShip(name)
    await this.ships.getByRole("link", { name: "Move", exact: true }).click()
    return new ShipsPage(this.page)
  }

  public constructor(page: Page) {
    super(page)
    this.details = page.getByRole("main").getByRole("article")
    this.heading = this.details.getByRole("heading", { level: 1 })
  }

  public attribute(label: PlanetAttribute): Locator {
    return this.details
      .getByRole("region", { name: "Planet attributes" })
      .getByText(label, { exact: true })
      .locator("..")
      .getByRole("definition")
  }

  public site(name: SurfaceSiteName | ClaimSite): Locator {
    return this.details.getByRole("button", { name, exact: true })
  }

  public siteArtwork(name: SurfaceSiteName | ClaimSite): Locator {
    return this.site(name).locator("image")
  }

  public get ships(): Locator {
    return this.details.getByRole("region", { name: "Ships at this planet" })
  }

  public shipDetail(label: ShipFact): Locator {
    return this.details
      .getByRole("region", { name: "Ship details" })
      .getByText(label, { exact: true })
      .locator("..")
      .getByRole("definition")
  }

  public get shipyard(): Locator {
    return this.details.getByRole("region", { name: "Shipyard production" })
  }
  public launch(status: "Draft" | "Planned", ship: "transport" | "scout" | "colony ship"): Locator {
    return this.details.getByRole("region", { name: "Hangar" }).getByRole("group", { name: `${status} ${ship}`, exact: true })
  }
  public get shipTypeChoice(): Locator {
    return this.shipyard.getByRole("combobox", { name: "Ship to build" })
  }
  public async chooseColonyShip(): Promise<void> {
    await this.shipTypeChoice.selectOption("COLONY_SHIP")
  }
  public async chooseScout(): Promise<void> {
    await this.shipTypeChoice.selectOption("SCOUT")
  }
  public async chooseTransport(): Promise<void> {
    await this.shipTypeChoice.selectOption("TRANSPORT")
  }
  public async buildShip(): Promise<void> {
    await this.shipyard.getByRole("button", { name: "Build ship" }).click()
  }
  public async cancelShipbuild(): Promise<void> {
    await this.shipyard.getByRole("button", { name: "Cancel shipbuild" }).click()
  }
  public async inspectShip(name: string): Promise<void> {
    await this.ships.getByRole("button", { name, exact: true }).click()
  }
  public get unloading(): Locator {
    return this.ships.getByRole("region", { name: "Unload cargo", exact: true })
  }
  public get plannedUnload(): Locator {
    return this.ships.getByRole("region", { name: "Planned unload", exact: true })
  }
  public get retainedCargo(): Locator {
    return this.plannedUnload.getByRole("region", { name: "Remaining cargo" })
  }
  public get retainedCargoHeading(): Locator {
    return this.retainedCargo.getByRole("heading")
  }
  public retainedItem(id: ItemId): Locator {
    return this.retainedCargo.getByText("Metal " + id, { exact: true })
  }
  public get unloadDestination(): Locator {
    return this.unloading.getByRole("combobox", { name: "Delivery ownership" })
  }
  public async chooseUnloadItem(id: ItemId): Promise<void> {
    await this.unloading.getByRole("checkbox", { name: "Unload Metal " + id }).check()
  }
  public async unloadAsPublic(): Promise<void> {
    await this.unloadDestination.selectOption("public")
  }
  public async submitUnload(): Promise<void> {
    await this.unloading.getByRole("button", { name: "Submit unload" }).click()
  }
  public async cancelUnload(): Promise<void> {
    await this.plannedUnload.getByRole("button", { name: "Cancel unload" }).click()
  }
  public get plannedLoad(): Locator {
    return this.ships.getByRole("region", { name: "Planned load" })
  }
  public async chooseCargo(id: ItemId): Promise<void> {
    await this.ships.getByRole("checkbox", { name: "Load Metal " + id }).check()
  }
  public async submitLoad(): Promise<void> {
    await this.ships.getByRole("button", { name: "Submit load" }).click()
  }
  public async cancelLoad(): Promise<void> {
    await this.plannedLoad.getByRole("button", { name: "Cancel load" }).click()
  }
  public cargoItem(id: ItemId): Locator {
    return this.ships
      .getByRole("list", { name: "Cargo items" })
      .getByRole("listitem")
      .filter({ has: this.page.getByText("Metal " + id, { exact: true }) })
  }
  public async openCargo(): Promise<void> {
    await this.ships.getByText(/^Cargo manifest ·/).click()
  }
  public get construction(): Locator {
    return this.details.getByRole("region", { name: "Command center construction" })
  }

  public async chooseRefinery(): Promise<void> {
    await this.construction.getByRole("combobox", { name: "Building to construct" }).selectOption("REFINERY")
  }
  public get refinery(): Locator {
    return this.details.getByRole("region", { name: "Refinery", exact: true })
  }
  public async refineMetal(id: ItemId): Promise<void> {
    await this.refinery.getByRole("checkbox", { name: "Refine Metal " + id }).check()
  }
  public async refineAsPublic(): Promise<void> {
    await this.refinery.getByRole("combobox", { name: "Alloy output" }).selectOption("public")
  }
  public async submitRefinement(): Promise<void> {
    await this.refinery.getByRole("button", { name: "Refine into alloy" }).click()
  }
  public get plannedRefinement(): Locator {
    return this.refinery.getByRole("region", { name: "Planned refinement" })
  }
  public async cancelRefinement(): Promise<void> {
    await this.plannedRefinement.getByRole("button", { name: "Cancel refinement" }).click()
  }
  public get components(): Locator {
    return this.details.getByRole("region", { name: "Source metals" })
  }
  public async chooseMine(): Promise<void> {
    await this.construction.getByRole("combobox", { name: "Building to construct" }).selectOption("MINE")
  }
  public get mineOutput(): Locator {
    return this.details.getByRole("combobox", { name: "Mine output" })
  }
  public async keepMineOutput(): Promise<void> {
    await this.mineOutput.selectOption("owner")
  }
  public releaseChoice(id: ItemId): Locator {
    return this.details.getByRole("checkbox", { name: "Release Metal " + id, exact: true })
  }
  public plannedRelease(id: ItemId): Locator {
    return this.details.getByRole("region", { name: "Planned release", exact: true }).filter({ hasText: id })
  }
  public async selectReleaseItem(id: ItemId): Promise<void> {
    await this.releaseChoice(id).check()
  }
  public async submitRelease(): Promise<void> {
    await this.details.getByRole("button", { name: "Make public" }).click()
  }
  public async cancelRelease(id: ItemId): Promise<void> {
    await this.plannedRelease(id).getByRole("button", { name: "Cancel release" }).click()
  }
  public async makeMineOutputPublic(): Promise<void> {
    await this.mineOutput.selectOption("public")
  }
  public get warehouse(): Locator {
    return this.details.getByRole("region", { name: "Colony warehouse", exact: true })
  }
  public warehouseItem(id: ItemId): Locator {
    return this.warehouse.locator("summary").filter({ hasText: id })
  }
  public async inspectItem(id: ItemId): Promise<void> {
    await this.warehouseItem(id).click()
  }
  public async chooseTradeCenter(): Promise<void> {
    await this.construction.getByRole("combobox", { name: "Building to construct" }).selectOption("TRADE_CENTER")
  }

  public async submitConstruction(): Promise<void> {
    await this.construction.getByRole("button", { name: "Submit construction" }).click()
  }

  public async cancelConstruction(): Promise<void> {
    await this.construction.getByRole("button", { name: "Cancel construction" }).click()
  }

  public get selectedSite(): Locator {
    return this.details.getByRole("status", { name: "Selected site" })
  }

  public async selectSite(name: SurfaceSiteName | ClaimSite): Promise<void> {
    await this.site(name).click()
  }

  public async reload(): Promise<void> {
    await this.page.reload()
  }

  public async returnToSystem(): Promise<GalaxyPage> {
    await this.details.getByRole("link", { name: /^Return to / }).click()
    // oxlint-disable-next-line eslint-js/no-restricted-syntax -- Avoid a cycle between the planet and galaxy page objects.
    const { GalaxyPage } = await import("./GalaxyPage.ts")
    return new GalaxyPage(this.page)
  }
}
