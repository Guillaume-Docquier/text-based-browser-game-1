import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"

test("SURF-0004 When a player inspects a built ship, the same shared type template supplies thrust, empty mass, capacity and current speed as for a starting ship of that type. A shipyard uses dedicated shipyard hex art.", async ({
  alice,
}) => {
  const home = await test.step("Open the home shipyard", async () => {
    const details = await CreateGamePage.createGame({ creator: alice })
    const galaxy = await details.startGame()
    await galaxy.openStarSystem(galaxy.ownStar(0))
    const home = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    await home.selectSite("Hex 3, Shipyard")
    await expect(home.siteArtwork("Hex 3, Shipyard")).toHaveAttribute("href", /shipyard/)
    return home
  })
  await test.step("Reserve the transport price, cancel and replan", async () => {
    await home.chooseTransport()
    await expect(home.shipyard).toContainText("Transport · 25 credits")
    await expect(home.launch("Draft", "transport")).toBeVisible()
    await expect(home.launch("Draft", "transport").getByRole("button")).toHaveCount(0)
    await home.buildShip()
    await expect(home.launch("Planned", "transport")).toBeVisible()
    await expect(home.launch("Draft", "transport")).toHaveCount(0)
    await expect(home.shipyard).toContainText("Planned transport")
    await expect(home.shipyard).toContainText("75 credits available")
    await home.cancelShipbuild()
    await expect(home.launch("Planned", "transport")).toHaveCount(0)
    await expect(home.shipTypeChoice).toHaveValue("")
    await expect(home.shipyard).toContainText("100 credits available")
    await home.chooseTransport()
    await home.buildShip()
    await expect(home.shipyard).toContainText("25 credits reserved")
    await home.toggleLockIn()
    await expect(home.credits).toHaveText("85", { timeout: 30_000 })
    await expect(home.launch("Planned", "transport")).toHaveCount(0)
  })
  await test.step("Inspect both stationary transports and their speed", async () => {
    for (const name of ["Transport T-01", "Transport T-1-1-1"]) {
      await home.inspectShip(name)
      await expect(home.shipDetail("Thrust")).toHaveText("64")
      await expect(home.shipDetail("Empty mass")).toHaveText("4")
      await expect(home.shipDetail("Cargo capacity")).toHaveText("4 slots")
      await expect(home.shipDetail("Current speed")).toHaveText("4 LY/turn")
      await expect(home.shipDetail("Cargo")).toHaveText("Empty")
    }
  })
  await test.step("Keep the shipyard selected and clear its unsubmitted choice on the next turn", async () => {
    await home.chooseScout()
    await expect(home.shipTypeChoice).toHaveValue("SCOUT")
    await home.toggleLockIn()
    await expect(home.credits).toHaveText("95", { timeout: 30_000 })
    await expect(home.site("Hex 3, Shipyard")).toHaveAttribute("aria-pressed", "true")
    await expect(home.shipTypeChoice).toHaveValue("")
  })
})
