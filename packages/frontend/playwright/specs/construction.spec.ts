import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("construction previews costs, persists privately, cancels, and completes at turn resolution", async ({ alice, bob }) => {
  const details = await test.step("Create a two-player game", async () =>
    await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    }))
  const galaxy = await test.step("Open an empty home-planet area", async () => {
    const galaxy = await details.startGame()
    await galaxy.openStarSystem(galaxy.ownStar(0))
    await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    await galaxy.selectArea(3)
    return galaxy
  })
  await test.step("Preview and submit the exact construction cost", async () => {
    await galaxy.chooseBuilding("Refinery")
    await expect(galaxy.area(3)).toHaveAttribute("aria-description", "Refinery · Draft")
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 12 drafted")
    await galaxy.submitConstruction()
    await expect(galaxy.area(3)).toHaveAttribute("aria-description", "Refinery · Committed")
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "88 of 100 credits available")
  })
  await test.step("Reload and keep the committed order", async () => {
    await galaxy.reload()
    await expect(galaxy.area(3)).toHaveAttribute("aria-description", "Refinery · Committed")
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "88 of 100 credits available")
    await galaxy.selectArea(3)
  })
  await test.step("Lock in, unlock, then cancel and replace construction", async () => {
    await galaxy.toggleLockIn()
    await expect(galaxy.cancelBuildOrder).toBeDisabled()
    await galaxy.toggleLockIn()
    await expect(galaxy.cancelBuildOrder).toBeEnabled()
    await galaxy.cancelConstruction()
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    await expect(galaxy.area(3)).toHaveAttribute("aria-description", "Empty area")
    await galaxy.chooseBuilding("Mine")
    await galaxy.submitConstruction()
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "93 of 100 credits available")
  })
  await test.step("Resolve the retained order when both players lock in", async () => {
    const bobDetails = new GameDetailsPage(bob.page)
    await bobDetails.reload()
    const bobGalaxy = await bobDetails.openGame()
    await galaxy.toggleLockIn()
    await bobGalaxy.toggleLockIn()
    await expect(galaxy.area(3)).toHaveAttribute("aria-description", "Mine", { timeout: 15000 })
    await expect(galaxy.credits).toHaveAttribute("aria-valuetext", "98 of 98 credits available")
    await expect(galaxy.planetView).toContainText("1 / 1 available")
    await expect(galaxy.cancelBuildOrder).not.toBeVisible()
  })
})
