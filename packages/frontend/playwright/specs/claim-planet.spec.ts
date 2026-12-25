import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("a colony ship privately claims a planet and unlocks construction next turn", async ({ alice, bob }) => {
  test.slow()
  const { player, target, observer } = await test.step("Choose an unclaimed planet in Alice's home system", async () => {
    const game = await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    })
    await game.reload()
    const galaxy = await game.startGame()
    await galaxy.openStarSystem(galaxy.ownStar(0))
    const system = await galaxy.systemHeading.innerText()
    await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))

    const participant = new GameDetailsPage(bob.page)
    await participant.reload()
    const view = await participant.openGame()
    await view.openStarSystem(view.opponentSystem(system))
    await view.openPlanetProfile(view.unclaimedPlanet(0))
    return { player: galaxy, target: await view.planetName.innerText(), observer: view }
  })

  await test.step("Build a shipyard", async () => {
    await player.selectArea(3)
    await player.chooseBuilding("Shipyard")
    await player.submitConstruction()
    await expect(player.cancelConstructionButton).toBeEnabled()
    await player.toggleLockIn()
    await observer.toggleLockIn()
    await expect(player.area(3)).toHaveAccessibleDescription("Shipyard", { timeout: 15000 })
  })

  await test.step("Build a colony ship", async () => {
    await player.selectArea(3)
    await player.buildColonyShip()
    await expect(player.area(3)).toHaveAccessibleDescription("Shipyard, Colony ship build committed")
    await player.toggleLockIn()
    await observer.toggleLockIn()
    await expect(player.colonyShip).toBeVisible({ timeout: 15000 })
  })

  await test.step("Move to the unclaimed planet and wait for arrival", async () => {
    await player.selectColonyShip()
    await player.chooseDestination(target)
    await player.submitMove()
    await expect(player.cancelMoveButton).toBeEnabled()
    await player.toggleLockIn()
    await observer.toggleLockIn()
    await expect(observer.colonyShip).toBeVisible({ timeout: 15000 })
    await expect(player.colonyShip).toHaveCount(0)
  })

  await test.step("Submit from the system map and cancel from the Hangar", async () => {
    await player.backToStarSystem()
    await player.selectColonyShipOnMap()
    await player.claimPlanet()
    await expect(player.cancelClaimButton).toBeEnabled()
    await player.openPlanetProfile(player.planet(target))
    await expect(player.colonyShip).toHaveAccessibleName(`Colony ship ${alice.alias} Claim`)
    await player.selectColonyShip()
    await player.cancelClaim()
    await expect(player.area(1)).toHaveAccessibleDescription("Empty area")
    await expect(player.colonyShip).toHaveAccessibleName(`Colony ship ${alice.alias}`)
  })

  await test.step("Alice submits another claim that Bob cannot see", async () => {
    await player.claimPlanet()
    await expect(player.cancelClaimButton).toBeEnabled()
    await expect(player.area(1)).toHaveAccessibleDescription("Command center, committed claim")
    await expect(player.planetDetails).toContainText("Unclaimed")
    await expect(observer.colonyShip).toHaveAccessibleName(`Colony ship ${alice.alias}`)
    await expect(observer.area(1)).toHaveAccessibleDescription("Empty area")
  })

  await test.step("Both players see the new owner and Command Center after resolution", async () => {
    await player.toggleLockIn()
    await observer.toggleLockIn()
    for (const view of [player, observer]) {
      await expect(view.area(1)).toHaveAccessibleDescription("Command center", { timeout: 15000 })
      await expect(view.planetDetails).toContainText(`Owned by ${alice.alias}`)
      await expect(view.colonyShip).toHaveCount(0)
    }
    await player.selectArea(2)
    await player.chooseBuilding("Mine")
    await player.submitConstruction()
    await expect(player.cancelConstructionButton).toBeEnabled()
  })
})
