import { test, expect } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"

test("a transport surveys an unseen planet between two turn endpoints", async ({ alice }) => {
  const details = await CreateGamePage.createGame({ creator: alice })
  const galaxy = await details.startGame()
  const fleet = await test.step("Check the unobserved planet, then send the home transport toward Sol", async () => {
    const list = await galaxy.openPlanets()
    await list.showAllPlanets()
    const unknown = await list.openCoordinate("45:82:50")
    await expect(unknown.attribute("Observation")).toHaveText("Unknown")
    const map = await unknown.openGalaxy()
    await map.openStarSystem(map.ownStar(0))
    const home = await map.openPlanetProfile(map.ownedPlanet(0))
    const fleet = await home.moveSelectedShip()
    await fleet.enterDestination("44:76")
    await fleet.submit()
    await expect(fleet.planned).toBeVisible()
    return fleet
  })
  await test.step("Pass the planet during the second segment", async () => {
    await fleet.toggleLockIn()
    await expect(fleet.underway).toBeVisible({ timeout: 30_000 })
    const remaining = Number(await fleet.turnsRemaining.innerText())
    await fleet.toggleLockIn()
    await expect(fleet.turnsRemaining).toHaveText(String(remaining - 1), { timeout: 30_000 })
  })
  await test.step("Read the remembered survey in the planet inspector", async () => {
    const list = await fleet.openPlanets()
    await list.showAllPlanets()
    const seen = await list.openCoordinate("45:82:50")
    await expect(seen.heading).toHaveText("planet 247692")
    await expect(seen.attribute("Observation")).toHaveText("Last observed · Turn 3")
    await expect(seen.attribute("Remaining metal deposit")).toHaveText("0")
    await expect(seen.site("Center hex, Empty")).toBeVisible()
    await seen.reload()
    await expect(seen.attribute("Observation")).toHaveText("Last observed · Turn 3")
  })
})
