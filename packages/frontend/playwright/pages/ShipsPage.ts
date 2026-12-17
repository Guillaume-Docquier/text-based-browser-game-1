import type { Locator, Page } from "@playwright/test"
import { GalaxyPage } from "./GalaxyPage.ts"
import { GamePage } from "./GamePage.ts"

export class ShipsPage extends GamePage {
  public readonly transport: Locator

  public constructor(page: Page) {
    super(page)
    this.transport = page.getByRole("row", { name: /Transport.*Sol/ })
  }

  public async openTransportOrigin(): Promise<GalaxyPage> {
    await this.transport
      .getByRole("link", { name: /^\d+:\d+:\d+$/ })
      .first()
      .click()
    return new GalaxyPage(this.page)
  }

  public async openTransportDestination(): Promise<GalaxyPage> {
    await this.transport
      .getByRole("link", { name: /^\d+:\d+:\d+$/ })
      .last()
      .click()
    return new GalaxyPage(this.page)
  }

  public async locateTransport(): Promise<GalaxyPage> {
    await this.transport.getByRole("link", { name: "Locate" }).click()
    return new GalaxyPage(this.page)
  }
}
