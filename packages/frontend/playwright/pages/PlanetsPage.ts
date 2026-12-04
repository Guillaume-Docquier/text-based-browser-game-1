import type { Locator, Page } from "@playwright/test"
import type { GalaxyPage } from "./GalaxyPage.ts"
import { GamePage } from "./GamePage.ts"
export class PlanetsPage extends GamePage {
  public static readonly urlPattern = new URLPattern({ pathname: "/games/:gameId/play/planets" })

  public readonly heading: Locator

  public constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { name: "Planets", exact: true })
  }

  public async firstPlanet(): Promise<{ name: string; coordinates: string }> {
    const row = this.page
      .getByRole("table", { name: "Owned planets" })
      .getByRole("row")
      .filter({ has: this.page.getByRole("link") })
      .first()
    return { name: await row.getByRole("cell").first().innerText(), coordinates: await row.getByRole("link").innerText() }
  }

  public async openCoordinate(coordinate: string): Promise<GalaxyPage> {
    await this.page.getByRole("link", { name: coordinate, exact: true }).click()
    // oxlint-disable-next-line eslint-js/no-restricted-syntax -- Avoid circular dependencies between GamePage and its subclasses.
    const { GalaxyPage } = await import("./GalaxyPage.ts")
    return new GalaxyPage(this.page)
  }
}
