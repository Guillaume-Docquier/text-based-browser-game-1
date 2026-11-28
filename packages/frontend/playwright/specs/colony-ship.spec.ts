import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"

test("FLET-0005 When a colony ship is stationed at turn start, its owner can move it through either entry point and cancel or replan before resolution on the same terms as other ships. It cannot carry any cargo.", async ({
  alice,
}) => {
  const details = await CreateGamePage.createGame({ creator: alice })
  const galaxy = await details.startGame()
  await galaxy.openStarSystem(galaxy.ownStar(0))
  const home = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
  const id = "C-1-1-1"
  const name = "Colony ship " + id
  const destination = "45:88:05"
  await test.step("Choose the colony ship, release its reservation, then build it", async () => {
    await home.selectSite("Hex 3, Shipyard")
    await expect(home.shipTypeChoice).toContainText("Transport · 25 credits")
    await expect(home.shipTypeChoice).toContainText("Scout · 15 credits")
    await expect(home.shipTypeChoice).toContainText("Colony ship · 35 credits")
    await home.chooseColonyShip()
    await home.buildShip()
    await expect(home.shipyard).toContainText("Planned colony ship")
    await expect(home.shipyard).toContainText("65 credits available")
    await home.cancelShipbuild()
    await expect(home.shipTypeChoice).toHaveValue("")
    await home.chooseColonyShip()
    await home.buildShip()
    await home.toggleLockIn()
    await expect(home.credits).toHaveText("75", { timeout: 30000 })
    await home.inspectShip(name)
    await expect(home.shipDetail("Cargo capacity")).toHaveText("0 slots")
    await expect(home.shipDetail("Current speed")).toHaveText("4 LY/turn")
  })
  const quote = await test.step("Use the ship’s own control to plan and cancel", async () => {
    const fleet = await home.moveSelectedShip(name)
    await fleet.enterDestination(destination)
    const facts = await fleet.quoteFacts.innerText()
    await fleet.submit()
    await expect(fleet.planned).toContainText(destination)
    await fleet.cancel()
    await expect(fleet.planned).toHaveCount(0)
    await expect(fleet.currentStation).toContainText("45:88:10")
    return facts
  })
  const planet = await test.step("Replan from an unclaimed planet and arrive", async () => {
    const list = await home.openPlanets()
    await list.showAllPlanets()
    const target = await list.openCoordinate(destination)
    await expect(target.attribute("Owner")).toHaveText("Unclaimed")
    const fleet = await target.moveHere()
    await fleet.chooseShip(id)
    await expect(fleet.quoteFacts).toHaveText(quote, { useInnerText: true })
    await fleet.submit()
    await expect(fleet.planned).toBeVisible()
    await fleet.toggleLockIn()
    await expect(fleet.currentStation).toContainText(destination, { timeout: 30000 })
    const planets = await fleet.openPlanets()
    await planets.showAllPlanets()
    return await planets.openCoordinate(destination)
  })
  await planet.reload()
  await planet.inspectShip(name)
  await expect(planet.shipDetail("Owner")).toHaveText(alice.alias)
  await expect(planet.shipDetail("Location")).toContainText(destination)
  await expect(planet.shipDetail("Cargo")).toHaveText("Empty")
  await expect(planet.attribute("Owner")).toHaveText("Unclaimed")
})
