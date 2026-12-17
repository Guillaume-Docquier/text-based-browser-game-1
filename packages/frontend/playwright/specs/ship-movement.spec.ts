import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("a player can cancel a Hangar departure from the galaxy and leave from the system map", async ({ alice, bob }) => {
  const galaxy = await test.step("Start a game with a second player", async () => {
    const game = await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    })
    await game.reload()
    return await game.startGame()
  })
  const star = await test.step("Commit a move from the Hangar to the home star", async () => {
    await galaxy.openStarSystem(galaxy.ownStar(0))
    const name = await galaxy.systemHeading.innerText()
    await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    await galaxy.selectTransportInHangar()
    await galaxy.chooseDestination(name)
    await expect(galaxy.shipDetails).toContainText("0.00 LY")
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 1 drafted")
    await galaxy.submitMove()
    await expect(galaxy.cancelMoveButton).toBeEnabled()
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuenow", "99")
    return name
  })
  await test.step("Check lock in and cancel the same order on the galaxy", async () => {
    await galaxy.backToStarSystem()
    await galaxy.useGalaxyButton()
    await galaxy.selectGalaxyTransport()
    await expect(galaxy.shipDetails).toContainText(star)
    await galaxy.toggleLockIn()
    await expect(galaxy.cancelMoveButton).toBeDisabled()
    await galaxy.toggleLockIn()
    await galaxy.cancelMove()
    await expect(galaxy.shipDetails).toHaveCount(0)
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuenow", "100")
  })
  await test.step("Redirect the transport to Sol from the system map", async () => {
    await galaxy.openStarSystem(galaxy.ownStar(0))
    await galaxy.selectTransportOnMap()
    await galaxy.chooseDestination("Sol")
    await galaxy.submitMove()
    await expect(galaxy.cancelMoveButton).toBeEnabled()
    await expect(galaxy.shipDetails).toContainText("Sol (")
  })
  await test.step("Locate the stationed transport in its home system before departure", async () => {
    const ships = await galaxy.openShips()
    const station = await ships.locateTransport()
    await expect(station.starSystemMap).toHaveAccessibleName(`${star} Star System map`)
    await expect(station.shipDetails).toContainText("Transport")
  })
  await test.step("Open the home planet directly from the transport's coordinates", async () => {
    const ships = await galaxy.openShips()
    const origin = await ships.openTransportOrigin()
    await expect(origin.planetView).toBeVisible()
    await expect(origin.starSystemMap).not.toBeVisible()
  })
  await test.step("Follow the committed destination from Ships to Sol", async () => {
    const ships = await galaxy.openShips()
    await expect(ships.transport).toContainText("Stationed")
    const destination = await ships.openTransportDestination()
    await expect(destination.starSystemMap).toHaveAccessibleName("Sol Star System map")
    await expect(destination.shipDetails).toHaveCount(0)
  })
  await test.step("Resolve the departure and locate the transport on its route", async () => {
    const ships = await galaxy.openShips()
    const bobGame = new GameDetailsPage(bob.page)
    await bobGame.reload()
    const bobGalaxy = await bobGame.openGame()
    await ships.toggleLockIn()
    await bobGalaxy.toggleLockIn()
    await expect(ships.transport).toContainText("In transit", { timeout: 15000 })
    const route = await ships.locateTransport()
    await expect(route.map).toBeVisible()
    await expect(route.shipDetails).toContainText("In transit")
    await expect(route.shipDetails).toContainText("Sol (")
  })
})
