import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("a construction order stays private until both players lock in and the mine is built", async ({ alice, bob }) => {
  const aliceGalaxy = await test.step("Alice starts a game with Bob", async () => {
    const details = await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    })
    await details.reload()
    return await details.startGame()
  })

  const systemName = await test.step("Alice drafts a mine on her home planet", async () => {
    await aliceGalaxy.openStarSystem(aliceGalaxy.ownStar(0))
    const name = await aliceGalaxy.systemHeading.innerText()
    await aliceGalaxy.openPlanetProfile(aliceGalaxy.ownedPlanet(0))
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Empty area")
    await aliceGalaxy.selectArea(3)
    await aliceGalaxy.chooseBuilding("Mine")
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Mine, draft construction")
    await expect(aliceGalaxy.availableCredits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 7 drafted")
    return name
  })

  await test.step("Alice submits the order and sees the committed cost after reloading", async () => {
    await aliceGalaxy.submitConstruction()
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Mine, committed construction")
    await aliceGalaxy.reload()
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Mine, committed construction")
    await expect(aliceGalaxy.availableCredits).toHaveAttribute("aria-valuetext", "93 of 100 credits available")
  })

  const bobGalaxy = await test.step("Bob sees an empty area on Alice's planet", async () => {
    const details = new GameDetailsPage(bob.page)
    await details.reload()
    const galaxy = await details.openGame()
    await galaxy.openStarSystem(galaxy.opponentSystem(systemName))
    await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    await expect(galaxy.area(3)).toHaveAccessibleDescription("Empty area")
    return galaxy
  })

  await test.step("Alice cancels the order and recovers her credits", async () => {
    await aliceGalaxy.selectArea(3)
    await aliceGalaxy.cancelConstruction()
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Empty area")
    await expect(aliceGalaxy.availableCredits).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
  })

  await test.step("Alice submits the mine again and cannot cancel it after locking in", async () => {
    await aliceGalaxy.chooseBuilding("Mine")
    await aliceGalaxy.submitConstruction()
    await expect(aliceGalaxy.cancelConstructionButton).toBeEnabled()
    await aliceGalaxy.toggleLockIn()
    await expect(aliceGalaxy.cancelConstructionButton).toBeDisabled()
  })

  await test.step("Bob locks in and both players see the completed mine", async () => {
    await bobGalaxy.toggleLockIn()
    await expect(aliceGalaxy.area(3)).toHaveAccessibleDescription("Mine", { timeout: 15000 })
    await expect(bobGalaxy.area(3)).toHaveAccessibleDescription("Mine", { timeout: 15000 })
    await expect(aliceGalaxy.availableCredits).toHaveAttribute("aria-valuetext", "98 of 98 credits available")
  })
})
