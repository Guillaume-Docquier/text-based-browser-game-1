import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"

test("FLET-0004 When a scout moves, both movement entry points use its current departure load and the same 1.5 LY current and segment scan radius as other ships. Its faster empty trip surveys a longer actual segment per turn.", async ({
  alice,
}) => {
  const details = await CreateGamePage.createGame({ creator: alice })
  const galaxy = await details.startGame()
  await galaxy.openStarSystem(galaxy.ownStar(0))
  const home = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
  const id = "S-1-1-1"
  await test.step("Build a scout and inspect its mass, capacity and speed", async () => {
    await home.selectSite("Hex 3, Shipyard")
    await home.chooseScout()
    await expect(home.shipyard).toContainText("Scout · 15 credits")
    await home.buildShip()
    await expect(home.shipyard).toContainText("Planned scout")
    await expect(home.shipyard).toContainText("85 credits available")
    await home.toggleLockIn()
    await expect(home.credits).toHaveText("95", { timeout: 30_000 })
    await home.inspectShip("Scout " + id)
    await expect(home.shipDetail("Thrust")).toHaveText("16")
    await expect(home.shipDetail("Empty mass")).toHaveText("0.25")
    await expect(home.shipDetail("Cargo capacity")).toHaveText("1 slot")
    await expect(home.shipDetail("Current speed")).toHaveText("8 LY/turn")
  })
  const quote = await test.step("Submit a move from the scout and cancel it", async () => {
    const fleet = await home.moveSelectedShip("Scout " + id)
    await fleet.enterDestination("44:76")
    await expect(fleet.preview).toContainText("8 LY per turn")
    const quote = await fleet.quoteFacts.innerText()
    await fleet.submit()
    await expect(fleet.planned).toContainText("44:76")
    await fleet.cancel()
    await expect(fleet.planned).toHaveCount(0)
    return quote
  })
  const fleet = await test.step("Send that scout from the Sun’s Move here control", async () => {
    const map = await home.openGalaxy()
    await map.openStarSystem(map.starNamed("Sol"))
    const fleet = await map.moveHere()
    await fleet.chooseShip(id)
    await expect(fleet.quoteFacts).toHaveText(quote, { useInnerText: true })
    await fleet.submit()
    await expect(fleet.planned).toBeVisible()
    await fleet.toggleLockIn()
    await expect(fleet.underway).toContainText("8 of", { timeout: 30_000 })
    return fleet
  })
  await test.step("Read the world passed on the scout’s first segment", async () => {
    const list = await fleet.openPlanets()
    await list.showAllPlanets()
    const passed = await list.openCoordinate("45:82:50")
    await expect(passed.attribute("Observation")).toHaveText("Last observed · Turn 3")
  })
})
