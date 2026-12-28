import { Assert, branded, type Branded } from "@guillaume-docquier/tools-ts"
import type { Locator, Page } from "@playwright/test"
import { GamePage } from "./GamePage.ts"
import type { LocatorIndex } from "./LocatorIndex.ts"

type StarLocator = Branded<"GalaxyStarLocator", Locator>
type StarSystemStarLocator = Branded<"StarSystemStarLocator", Locator>
type PlanetLocator = Branded<"GalaxyPlanetLocator", Locator>

export class GalaxyPage extends GamePage {
  public static readonly urlPattern = new URLPattern({ pathname: "/games/:gameId/play/galaxy" })

  private readonly stars: Locator
  public readonly starSystemStar: StarSystemStarLocator
  public readonly systemHeading: Locator

  public readonly heading: Locator
  public readonly map: Locator

  public readonly ownStars: Locator
  public readonly opponentStars: Locator
  public readonly sharedStars: Locator

  public readonly starSystemMap: Locator
  public readonly shipDetails: Locator
  public readonly planetDetails: Locator
  public readonly cancelConstructionButton: Locator

  public readonly ownedPlanets: Locator
  public readonly unclaimedPlanets: Locator

  public constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { name: "Galaxy", exact: true })
    this.map = page.getByRole("group", { name: "Galaxy map" })
    this.stars = page.getByRole("button", { name: /^View .+ Star System/ })

    this.ownStars = page.getByRole("button", { name: / Star System with your planets$/ })
    this.opponentStars = page.getByRole("button", { name: / Star System with opponents' planets$/ })
    this.sharedStars = page.getByRole("button", { name: / Star System with your and opponents' planets$/ })

    this.starSystemMap = page.getByRole("group", { name: / Star System map$/ })
    this.starSystemStar = branded(page.getByRole("button", { name: /^Return to Galaxy from / }))

    this.systemHeading = page.getByRole("heading", { name: /^System \d{2}:\d{2}$/ })
    this.ownedPlanets = page.getByRole("button", { name: /^View .+ details, owned by / })
    this.unclaimedPlanets = page.getByRole("button", { name: /^View .+ details$/ })

    this.shipDetails = page.getByRole("region", { name: "Ship details" })
    this.planetDetails = page.getByRole("region", { name: "Planet details" })
    this.cancelConstructionButton = this.planetDetails.getByRole("button", { name: "Cancel construction" })
  }

  public get sol(): StarLocator {
    return branded(this.page.getByRole("button", { name: "View Sol Star System", exact: true }))
  }

  public star(index: LocatorIndex): StarLocator {
    return branded(index === "last" ? this.stars.last() : this.stars.nth(index))
  }

  public ownStar(index: LocatorIndex): StarLocator {
    return branded(index === "last" ? this.ownStars.last() : this.ownStars.nth(index))
  }

  public async starName(): Promise<string> {
    const name = await this.starSystemStar.textContent()
    Assert.isDefined(name)
    return name
  }

  public opponentSystem(name: string): StarLocator {
    return branded(this.page.getByRole("button", { name: `View ${name} Star System with opponents' planets`, exact: true }))
  }

  public async openStarSystem(star: StarLocator): Promise<void> {
    await star.click()
  }

  public planet(name: string): PlanetLocator {
    return branded(this.page.getByRole("button", { name: `View ${name} details` }))
  }

  public ownedPlanet(index: LocatorIndex): PlanetLocator {
    return branded(index === "last" ? this.ownedPlanets.last() : this.ownedPlanets.nth(index))
  }

  public unclaimedPlanet(index: LocatorIndex): PlanetLocator {
    return branded(index === "last" ? this.unclaimedPlanets.last() : this.unclaimedPlanets.nth(index))
  }

  public async selectTransportOnMap(): Promise<void> {
    await this.starSystemMap.getByRole("button", { name: /^Transport,/ }).click()
  }

  public async selectColonyShipOnMap(): Promise<void> {
    await this.starSystemMap.getByRole("button", { name: /^Colony ship,/ }).click()
  }

  public get cancelMoveButton(): Locator {
    return this.shipDetails.getByRole("button", { name: "Cancel move" })
  }

  public get stationCoordinates(): Locator {
    return this.shipDetails.getByRole("link", { name: /^\d\d:\d\d:\d\d$/ })
  }

  public async openShipStation(): Promise<void> {
    await this.stationCoordinates.click()
  }

  public shipCoordinate(coordinates: string): Locator {
    return this.shipDetails.getByRole("link", { name: coordinates, exact: true })
  }

  public async chooseDestination(query: string, option = `${query} (`): Promise<void> {
    await this.shipDetails.getByRole("radio", { name: "Move", exact: true }).check()
    await this.shipDetails.getByRole("combobox", { name: "Destination" }).fill(query)
    await this.page.getByRole("option", { name: option }).click()
  }
  public async submitMove(): Promise<void> {
    await this.shipDetails.getByRole("button", { name: "Submit move" }).click()
  }
  public async selectGalaxyTransport(): Promise<void> {
    await this.map.getByRole("button", { name: /^Transport,/ }).click()
  }
  public async cancelMove(): Promise<void> {
    await this.cancelMoveButton.click()
  }

  public async selectTransportInHangar(): Promise<void> {
    await this.planetDetails.getByRole("button", { name: /^Transport / }).click()
  }

  public get planetName(): Locator {
    return this.planetDetails.getByRole("heading", { level: 1 })
  }

  public get colonyShip(): Locator {
    return this.planetDetails.getByRole("button", { name: /^Colony ship / })
  }

  public async buildColonyShip(): Promise<void> {
    await this.planetDetails.getByRole("combobox", { name: "Ship type" }).click()
    await this.page.getByRole("option", { name: "Colony ship" }).click()
    await this.planetDetails.getByRole("button", { name: "Submit build order" }).click()
  }

  public async selectColonyShip(): Promise<void> {
    await this.colonyShip.click()
  }

  public async claimPlanet(): Promise<void> {
    await this.shipDetails.getByRole("radio", { name: "Claim planet" }).check()
    await this.shipDetails.getByRole("button", { name: "Submit claim" }).click()
  }

  public get cancelClaimButton(): Locator {
    return this.shipDetails.getByRole("button", { name: "Cancel claim" })
  }

  public async cancelClaim(): Promise<void> {
    await this.cancelClaimButton.click()
  }

  public async openPlanetProfile(planet: PlanetLocator): Promise<void> {
    await planet.click()
  }

  public area(number: number): Locator {
    return this.planetDetails.getByRole("button", { name: `Area ${number}`, exact: true })
  }

  public async selectArea(number: number): Promise<void> {
    await this.area(number).click()
  }

  public async chooseBuilding(name: string): Promise<void> {
    await this.planetDetails.getByRole("combobox", { name: "Building" }).click()
    await this.page.getByRole("option", { name, exact: true }).click()
  }

  public async submitConstruction(): Promise<void> {
    await this.planetDetails.getByRole("button", { name: "Submit construction" }).click()
  }

  public async cancelConstruction(): Promise<void> {
    await this.cancelConstructionButton.click()
  }

  public async reload(): Promise<void> {
    await this.page.reload()
  }

  public async backToStarSystem(): Promise<void> {
    await this.page.getByRole("button", { name: "Back to star system" }).click()
  }

  public async useGalaxyButton(): Promise<void> {
    await this.page.getByRole("button", { name: "Galaxy", exact: true }).click()
  }

  public async returnToGalaxy(): Promise<void> {
    await this.starSystemStar.click()
  }

  public planetProfileHeading(name: string): Locator {
    return this.planetDetails.getByRole("heading", { name, exact: true })
  }

  public planetOwnershipLabel(planet: PlanetLocator): Locator {
    return planet.locator(":scope > text")
  }
}
