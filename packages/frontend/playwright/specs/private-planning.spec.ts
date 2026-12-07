import { EventEmitter, once } from "node:events"
import { clerk, clerkSetup } from "@clerk/testing/playwright"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { HomePage } from "../pages/HomePage.ts"

test.describe("Competing orders in two tabs", () => {
  test.use({ expectedBrowserDiagnostics: { messages: [/409/, /API request failed/] } })

  test("two tabs converge on one construction and restore the balance when the other tab cancels", async ({ alice }) => {
    const details = await CreateGamePage.createGame({ creator: alice })
    const galaxy = await details.startGame()
    await galaxy.openStarSystem(galaxy.ownStar(0))
    const first = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    const otherTab = await alice.page.context().newPage()
    const second = await first.openInTab(otherTab)
    await second.selectSite("Hex 1, Command center")
    await expect(second.construction).toContainText("100 credits available")

    let worldReads = 0
    alice.page.context().on("request", (request) => {
      if (new URL(request.url()).pathname.includes("gameplay.getPlayerView")) {
        worldReads++
      }
    })
    await test.step("Prepare incompatible orders for the same site in both tabs", async () => {
      await first.selectSite("Hex 4, Empty")
      await first.chooseTradeCenter()
      await second.selectSite("Hex 4, Empty")
      await second.chooseMine()
    })
    const network = new EventEmitter()
    const submitted = once(network, "submitted")
    const deliver = once(network, "deliver")
    await otherTab.route("**/trpc/gameplay.submitOrder?*", async (route) => {
      network.emit("submitted")
      await deliver
      await route.continue()
    })
    await test.step("Submit the trade center while the second tab's request is in transit", async () => {
      await second.submitConstruction()
      await submitted
      await first.submitConstruction()
      await expect(first.site("Hex 4, Planned trade center")).toBeVisible()
      await expect(second.site("Hex 4, Planned trade center")).toBeVisible()
      network.emit("deliver")
      await expect(second.construction.getByRole("alert")).toHaveText("This building already has an order.")
      await expect(first.construction).toContainText("70 credits available")
      await expect(second.construction).toContainText("70 credits available")
    })
    await test.step("Cancel in the second tab and see the site and credits return in both", async () => {
      await second.cancelConstruction()
      await expect(first.site("Hex 4, Empty")).toBeVisible()
      await expect(second.site("Hex 4, Empty")).toBeVisible()
      await expect(first.construction).toContainText("100 credits available")
      await expect(second.construction).toContainText("100 credits available")
      expect(worldReads).toBe(0)
    })
    await otherTab.close()
  })
})

test("switching accounts in one tab retires the first player's world and plan", async ({ clerkConfig, alice, bob, page }) => {
  await clerkSetup(clerkConfig)
  const entry = await HomePage.goto(page)
  await clerk.signIn({ page, emailAddress: alice.email })
  await expect(entry.navbar.userMenuButton).toBeVisible()
  const gameName = `Switch account ${crypto.randomUUID()}`
  const details = await CreateGamePage.createGame({
    creator: { ...alice, page },
    participants: [bob],
    settings: { gameName, maxPlayers: 2 },
  })
  await details.reload()
  const galaxy = await details.startGame()
  await galaxy.openStarSystem(galaxy.ownStar(0))
  const aliceHome = await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))

  const connection = await page.context().newCDPSession(page)
  await connection.send("Fetch.enable", { patterns: [{ urlPattern: "*gameplay.submitOrder*", requestStage: "Response" }] })
  const canceled = page.waitForEvent("requestfailed", (request) => request.url().includes("gameplay.submitOrder"))
  await test.step("Receive Alice's accepted plan while its HTTP reply is delayed", async () => {
    await aliceHome.selectSite("Hex 3, Shipyard")
    await aliceHome.chooseScout()
    await aliceHome.buildShip()
    await expect(aliceHome.shipyard).toContainText("Planned scout")
    await expect(aliceHome.shipyard).toContainText("85 credits available")
  })
  const home = await aliceHome.returnHome()
  await test.step("Sign out Alice and sign in Bob in the same tab", async () => {
    await clerk.signOut({ page })
    await expect(home.navbar.signInLink).toBeVisible()
    await clerk.signIn({ page, emailAddress: bob.email })
    await expect(home.navbar.userMenuButton).toBeVisible()
  })
  await test.step("Open Bob's home world and submit against Bob's budget", async () => {
    const games = await home.playForFree()
    const bobDetails = await games.openGame(gameName)
    const bobGalaxy = await bobDetails.openGame()
    await bobGalaxy.openStarSystem(bobGalaxy.ownStar(0))
    const bobHome = await bobGalaxy.openPlanetProfile(bobGalaxy.ownedPlanet(0))
    await expect(bobHome.attribute("Owner")).toHaveText(bob.alias)
    await bobHome.selectSite("Hex 3, Shipyard")
    await expect(bobHome.shipyard).toContainText("100 credits available")
    expect((await canceled).failure()?.errorText).toContain("ERR_ABORTED")
    await connection.detach()
    await bobHome.chooseTransport()
    await bobHome.buildShip()
    await expect(bobHome.shipyard).toContainText("Planned transport")
    await expect(bobHome.shipyard).toContainText("75 credits available")
    await expect(bobHome.shipyard).not.toContainText("Planned scout")
  })
})
