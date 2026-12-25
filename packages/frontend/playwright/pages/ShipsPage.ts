import type { Locator, Page } from "@playwright/test"
import { GalaxyPage } from "./GalaxyPage.ts"
import { GamePage } from "./GamePage.ts"

export class ShipsPage extends GamePage {
  private readonly transports: Locator

  public constructor(page: Page) {
    super(page)
    this.transports = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "Transport", exact: true }) })
  }

  public transport(owner: string): Locator {
    return this.transports.filter({ has: this.page.getByRole("cell", { name: owner, exact: true }) })
  }

  public transportCoordinate(owner: string, coordinates: string): Locator {
    return this.transport(owner).getByRole("link", { name: coordinates, exact: true })
  }

  public async openTransportOrigin(owner: string): Promise<GalaxyPage> {
    await this.transport(owner)
      .getByRole("link", { name: /^\d+:\d+:\d+$/ })
      .first()
      .click()
    return new GalaxyPage(this.page)
  }

  public async openTransportDestination(owner: string): Promise<GalaxyPage> {
    await this.transport(owner)
      .getByRole("link", { name: /^\d+:\d+:\d+$/ })
      .last()
      .click()
    return new GalaxyPage(this.page)
  }

  public async locateTransport(owner: string): Promise<GalaxyPage> {
    await this.transport(owner).getByRole("link", { name: "Locate" }).click()
    return new GalaxyPage(this.page)
  }
}
