import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("private construction reserves credits and capacity until cancellation or turn resolution", async ({ alice, bob }) => {
  const game = await CreateGamePage.createGame({ creator: alice, participants: [bob], settings: { maxPlayers: 2 } })
  const owner = await game.startGame()
  const otherGame = new GameDetailsPage(bob.page)
  await otherGame.reload()
  const opponent = await otherGame.openGame()

  await test.step("Both players inspect Alice's planet", async () => {
    await owner.openStarSystem(owner.ownStar(0))
    const systemName = await owner.systemHeading.innerText()
    await opponent.openStarSystem(opponent.opponentSystem(systemName))
    await owner.openPlanetProfile(owner.ownedPlanet(0))
    await opponent.openPlanetProfile(opponent.ownedPlanet(0))
  })

  await test.step("Draft and commit a mine on area 3", async () => {
    await owner.selectArea(3)
    await owner.chooseBuilding("Mine")
    await expect(owner.surfaceArea(3)).toHaveAccessibleDescription("Mine, draft construction")
    await expect(owner.credits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 7 drafted")
    await owner.submitConstruction()
    await expect(owner.surfaceArea(3)).toHaveAccessibleDescription("Mine, committed construction")
    await expect(owner.credits).toHaveAttribute("aria-valuenow", "93")
    await expect(opponent.surfaceArea(3)).toHaveAccessibleDescription("Empty area")
    await owner.selectArea(4)
    await expect(owner.planetView).toContainText("You have used all construction capacity on this planet.")
  })

  await test.step("Reload, lock in, then unlock and cancel", async () => {
    await owner.reload()
    await owner.selectArea(3)
    await owner.toggleLockIn()
    await expect(owner.cancelConstructionButton).toBeDisabled()
    await owner.toggleLockIn()
    await owner.cancelConstruction()
    await expect(owner.credits).toHaveAttribute("aria-valuenow", "100")
    await expect(owner.surfaceArea(3)).toHaveAccessibleDescription("Empty area")
  })

  await test.step("Replace the order and see the completed shipyard on both screens", async () => {
    await owner.selectArea(4)
    await owner.chooseBuilding("Shipyard")
    await owner.submitConstruction()
    await expect(owner.surfaceArea(4)).toHaveAccessibleDescription("Shipyard, committed construction")
    await owner.toggleLockIn()
    await opponent.toggleLockIn()
    await expect(owner.surfaceArea(4)).toHaveAccessibleDescription("Shipyard", { timeout: 15000 })
    await expect(opponent.surfaceArea(4)).toHaveAccessibleDescription("Shipyard", { timeout: 15000 })
    await expect(owner.credits).toHaveAttribute("aria-valuetext", "95 of 95 credits available")
    await expect(owner.surfaceArea(3)).toHaveAccessibleDescription("Empty area")
  })
})
