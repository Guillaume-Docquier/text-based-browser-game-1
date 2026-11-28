import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"

test("SURF-0005 When an owner constructs a mine for 15 credits, it occupies the chosen permanent site with dedicated mine artwork. A mine first extracts on a turn when it exists at turn start.", async ({
  alice,
}) => {
  const details = await CreateGamePage.createGame({ creator: alice })
  const galaxy = await details.startGame()
  await galaxy.openStarSystem(galaxy.ownStar(0))
  const home = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
  const name = "Colony ship C-1-1-1",
    address = "45:87:30"
  const planet = await test.step("Fly to and claim a productive planet", async () => {
    await home.selectSite("Hex 3, Shipyard")
    await home.chooseColonyShip()
    await home.buildShip()
    await expect(home.shipyard).toContainText("Planned colony ship")
    await home.toggleLockIn()
    await expect(home.credits).toHaveText("75", { timeout: 30000 })
    const fleet = await home.moveSelectedShip(name)
    await fleet.enterDestination(address)
    await fleet.submit()
    await expect(fleet.planned).toBeVisible()
    await fleet.toggleLockIn()
    await expect(fleet.currentStation).toContainText(address, { timeout: 30000 })
    const list = await fleet.openPlanets()
    await list.showAllPlanets()
    const colony = await list.openCoordinate(address)
    await colony.inspectShip(name)
    await colony.claimPlanet()
    await expect(colony.plannedClaim).toContainText(address)
    await colony.toggleLockIn()
    await expect(colony.attribute("Owner")).toHaveText(alice.alias, { timeout: 30000 })
    return colony
  })
  await test.step("Build a mine and inspect it before its first extraction", async () => {
    await planet.chooseMine()
    await planet.selectSite("Hex 2, Empty")
    await expect(planet.construction).toContainText("Mine on Hex 2 · 15 credits")
    await planet.submitConstruction()
    await expect(planet.site("Hex 2, Planned mine")).toBeVisible()
    await planet.toggleLockIn()
    await expect(planet.siteArtwork("Hex 2, Mine")).toHaveAttribute("href", /mine/, { timeout: 30000 })
    await expect(planet.attribute("Remaining metal deposit")).toHaveText("10")
    await expect(planet.pile("Private drop-off")).toContainText("Empty")
    await expect(planet.mineOutput).toHaveValue("DROP_OFF")
  })
  await test.step("Inspect the producer of each pickup item after the next turn", async () => {
    await planet.directMineToPickup()
    await expect(planet.mineOutput).toHaveValue("PICKUP")
    await planet.toggleLockIn()
    await expect(planet.attribute("Remaining metal deposit")).toHaveText("8", { timeout: 30000 })
    await expect(planet.pile("Public pickup")).toContainText("Public pickup · 2")
    await expect(planet.pile("Private drop-off")).toContainText("Empty")
    for (const unit of [1, 2]) {
      const id = "M-06b0a274-bb8a-5d2a-af2c-6797fa470915-2-5-" + unit
      await planet.inspectMetal("Public pickup", id)
      await expect(planet.pile("Public pickup")).toContainText(alice.alias)
    }
    await planet.reload()
    await expect(planet.pile("Public pickup")).toContainText("Public pickup · 2")
  })
})
