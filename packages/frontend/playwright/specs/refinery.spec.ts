import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
test("SURF-0006 When a refinery is built for 25 credits, it occupies its permanent site with dedicated refinery art. A refinery present at turn start may receive one order from its owner and stays idle without an order.", async ({
  alice,
}) => {
  const game = await CreateGamePage.createGame({ creator: alice })
  const galaxy = await game.startGame()
  await galaxy.openStarSystem(galaxy.ownStar(0))
  const planet = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
  await planet.chooseRefinery()
  await planet.selectSite("Hex 4, Empty")
  await planet.submitConstruction()
  await expect(planet.site("Hex 4, Planned refinery")).toBeVisible()
  await expect(planet.refinery).toHaveCount(0)
  await planet.toggleLockIn()
  await expect(planet.credits).toHaveText("85", { timeout: 30000 })
  await expect(planet.siteArtwork("Hex 4, Refinery")).toHaveAttribute("href", /refinery/)
  await expect(planet.refinery).toContainText("0 of 4 metals selected")
  await expect(planet.plannedRefinement).toHaveCount(0)
  await planet.toggleLockIn()
  await expect(planet.credits).toHaveText("95", { timeout: 30000 })
  await planet.reload()
  await planet.selectSite("Hex 4, Refinery")
  await expect(planet.pile("Private drop-off")).toContainText("Empty")
  await expect(planet.pile("Public pickup")).toContainText("Empty")
  await expect(planet.plannedRefinement).toHaveCount(0)
})
