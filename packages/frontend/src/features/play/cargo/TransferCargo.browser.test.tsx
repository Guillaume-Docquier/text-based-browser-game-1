import { Assert, noop } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { createResourceStub } from "shared/domain/world/resources/Resource.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, it, expect } from "vitest"
import { page } from "vitest/browser"
import { setupBrowserApiWorker } from "@/testing/browserApiWorker.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { GalaxyPage } from "../galaxy/GalaxyPage.tsx"
import * as stories from "../planets/PlanetDetails.stories.tsx"
import { createPlayGameContextStub, createShipViewStub, visiblePlanet, visibleStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"

const { BlockedCancellation, CargoTransfers, ForeignWarehouse, SixteenResourceTransfer } = composeStories(stories)
const warehouse = page.getByRole("region", { name: "Warehouse" })
const details = page.getByRole("region", { name: "Ship details" })
const dialog = page.getByRole("dialog", { name: "Transfer cargo" })
const source = dialog.getByRole("region", { name: "Source inventory" })
const recipient = dialog.getByRole("region", { name: "Destination inventory" })
const metals = source.getByRole("button", { name: "Metal", exact: true })
const submit = dialog.getByRole("button", { name: "Submit transfer" })
const send = { name: "Send cargo", exact: true }
const receive = { name: "Receive cargo", exact: true }
const cargoAction = { name: /^(Send|Receive) cargo$/ }

describe("Transfer cargo submission", () => {
  const worker = setupBrowserApiWorker()

  it("should keep a rejected transfer from a departing ship at a foreign planet open until the retry succeeds", async () => {
    await page.viewport(1280, 850)
    const owner = createPlayerStub({ alias: "Nova" })
    const planet = createPlanetStub({ ownerPlayerId: owner.id })
    const star = createStarStub({ x: 2 })
    const game = createPlayGameContextStub({ galaxy: { systems: [{ star: visibleStar(star), planets: [visiblePlanet(planet)] }] } })
    const { player, gameId, turn } = game.worldView
    const navigation = NavigationState.stationed({ at: BodyRef.planet({ planetId: planet.id }) })
    const scout = createShipViewStub({ ownerPlayerId: player.id, type: ShipType.SCOUT, navigation })
    const transport = createShipViewStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, navigation })
    const move = createMoveShipOrderStub({ playerId: player.id, shipId: scout.id, destination: BodyRef.star({ starId: star.id }) })
    const metal = createResourceStub({ location: InventoryRef.ship({ shipId: scout.id }) })
    const retry = Promise.withResolvers<Response>()
    const responses = [HttpResponse.json([{ error: { message: "Transfer rejected", code: -32603 } }], { status: 500 }), retry.promise]
    const requests: unknown[] = []
    worker.use(
      http.post("*/trpc/gameplay.submitOrder", async ({ request }) => {
        requests.push(await request.json())
        const response = responses.shift()
        Assert.isDefined(response)
        return await response
      }),
    )
    await renderApplicationPage(
      <PlayGameContextProvider
        gameDetails={{ ...game.gameDetails, players: [...game.gameDetails.players, owner] }}
        worldView={{ ...game.worldView, ships: [scout, transport], inventory: [metal] }}
        ordersForTurn={{ turn, orders: [move] }}
        turnState={{ ...game.turnState, turnEndsAt: new Date(Date.now() + 3_600_000).toISOString() }}
      >
        <div className="flex h-screen">
          <GalaxyPage planetId={planet.id} onChangePlanet={noop} />
        </div>
      </PlayGameContextProvider>,
    )

    await page.mark("Submit a transfer from a ship with a move order", async () => {
      await page.getByRole("button", { name: /Scout Alice/ }).click()
      await expect.element(details.getByRole("heading", { name: "Move order" })).toBeVisible()
      await details.getByRole("button", send).click()
      await dialog.getByRole("combobox", { name: "To" }).click()
      await page.getByRole("option", { name: /Transport/ }).click()
      await metals.first().click()
      await submit.click()
      await expect.element(dialog.getByRole("alert")).toHaveTextContent("Transfer rejected")
      await expect.element(metals.first()).toHaveAttribute("aria-pressed", "true")
      await expect.element(recipient.getByRole("img", { name: "Metal draft incoming" })).toBeVisible()
    })
    await page.mark("Retry the same draft and wait for confirmation", async () => {
      await submit.click()
      await expect.poll(() => requests.length).toBe(2)
      await expect.element(submit).toBeDisabled()
      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument()
      await expect.element(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled()
      retry.resolve(HttpResponse.json([{ result: {} }]))
      await expect.element(dialog).not.toBeInTheDocument()
      const expected = {
        0: {
          gameId,
          turn,
          type: OrderType.TRANSFER_CARGO,
          from: metal.location,
          to: InventoryRef.ship({ shipId: transport.id }),
          resourceIds: [metal.id],
        },
      }
      expect(requests).toStrictEqual([expected, expected])
    })
  })
})

describe("Transfer cargo", () => {
  it("should swap inventories and clear the draft even when one side is empty", async () => {
    await page.viewport(1280, 850)
    await CargoTransfers.run()
    const swap = dialog.getByRole("button", { name: "Swap inventories" })
    const from = dialog.getByRole("combobox", { name: "From" })
    const to = dialog.getByRole("combobox", { name: "To" })

    await page.mark("Switch the Warehouse to the destination before choosing a ship", async () => {
      await warehouse.getByRole("button", send).click()
      await swap.click()
      await expect.element(to.getByText("Warehouse")).toBeVisible()
      await expect.element(to.getByText("5/∞")).toBeVisible()
      await from.click()
      await expect.element(page.getByRole("listbox")).toBeVisible()
      await expect.element(page.getByRole("option", { name: /Colony ship/ })).not.toBeInTheDocument()
      await page.getByRole("option", { name: /Transport.*1[/]4/ }).click()
      await metals.first().click()
      await expect.element(submit).toBeEnabled()
    })

    await page.mark("Reverse the draft and start with an empty selection", async () => {
      await swap.click()
      await expect.element(from.getByText("Warehouse")).toBeVisible()
      await expect.element(to.getByText("Transport")).toBeVisible()
      await expect.element(submit).toBeDisabled()
      await swap.click()
      await expect.element(metals.first()).toHaveAttribute("aria-pressed", "false")
    })
  })

  it("should preselect only the destination when receiving cargo at the Warehouse", async () => {
    await page.viewport(1280, 850)
    await CargoTransfers.run()
    await page.mark("Receive cargo at the Warehouse", async () => {
      await warehouse.getByRole("button", receive).click()
      await expect.element(recipient.getByText("Warehouse")).toBeVisible()
      await expect.element(source.getByText("Choose inventory")).toBeVisible()
      await expect.element(submit).toBeDisabled()
    })
  })

  it.each([600, 1280])("should center the direction arrow on the taller inventory at %i px", async (width) => {
    await page.viewport(width, 850)
    await CargoTransfers.run()
    await page.mark("Compare the arrow with the two-row Warehouse on either side of the Transport", async () => {
      await warehouse.getByRole("button", send).click()
      await dialog.getByRole("combobox", { name: "To" }).click()
      await page.getByRole("option", { name: /Transport/ }).click()

      const expectCenteredArrow = (inventory: typeof source): void => {
        const tiles = inventory.getByRole("img", { name: "Metal", exact: true })
        const top = tiles.first().element().getBoundingClientRect().top
        const bottom = tiles.last().element().getBoundingClientRect().bottom
        const arrow = dialog.getByRole("img", { name: "Transfer direction" }).element().getBoundingClientRect()
        expect(arrow.top + arrow.height / 2).toBeCloseTo((top + bottom) / 2, 0)
      }

      expectCenteredArrow(source)
      await dialog.getByRole("button", { name: "Swap inventories" }).click()
      expectCenteredArrow(recipient)
    })
  })

  it("should cap the draft at the remaining slots and submit or cancel the entire batch", async () => {
    await page.viewport(1440, 900)
    await CargoTransfers.run()
    await page.mark("Load a Transport with three empty slots", async () => {
      await warehouse.getByRole("button", send).click()
      await expect.poll(() => dialog.getByRole("combobox", { name: "From" }).element().textContent).toContain("Warehouse")
      await expect.element(submit).toBeDisabled()
      await dialog.getByRole("combobox", { name: "To" }).click()
      await expect.element(page.getByRole("listbox")).toBeVisible()
      await expect.element(page.getByRole("option", { name: /Colony ship/ })).not.toBeInTheDocument()
      await page.getByRole("option", { name: /Transport.*1[/]4/ }).click()
      const sourceWidth = source.element().getBoundingClientRect().width
      const destinationWidth = recipient.element().getBoundingClientRect().width
      await metals.nth(0).click()
      await expect.element(metals.first()).toHaveAttribute("aria-pressed", "true")
      expect(source.element().getBoundingClientRect().width).toBe(sourceWidth)
      expect(recipient.element().getBoundingClientRect().width).toBe(destinationWidth)
      await metals.nth(1).click()
      await metals.nth(2).click()
      await expect.element(metals.nth(3)).toBeDisabled()
      await expect.poll(() => recipient.element().textContent).toContain("Mass 8")
      await expect.poll(() => recipient.element().textContent).not.toContain("Travel time")
      expect(recipient.getByRole("img", { name: "Metal draft incoming" }).all()).toHaveLength(3)
      await recipient.getByRole("button", { name: "Remove Metal from transfer" }).nth(1).click()
      await expect.element(metals.nth(1)).toHaveAttribute("aria-pressed", "false")
      await expect.element(metals.nth(3)).toBeEnabled()
      await metals.nth(3).click()
      await expect.element(metals.nth(1)).toBeDisabled()
      await metals.nth(3).click()
      await expect.poll(() => recipient.element().textContent).toContain("Mass 7")
      await submit.click()
    })
    await page.mark("Cancel from the ship and release the Warehouse resources", async () => {
      await expect.element(dialog).not.toBeInTheDocument()
      const transfer = warehouse.getByRole("listitem")
      await expect.element(transfer.getByRole("button", { name: "Cancel transfer to transport, 2 metal" })).toBeVisible()
      expect(transfer.getByRole("img", { name: "Metal" }).all()).toHaveLength(2)
      await page.getByRole("button", { name: /Transport Mira/ }).click()
      await expect.poll(() => details.element().textContent).toContain("Weight7Thrust64Cargo space3 / 4")
      await expect.element(details.getByText("1.51 LY/turn")).toBeVisible()
      expect(getComputedStyle(details.getByText("2 turns").element()).color).toBe(getComputedStyle(details.getByText("64").element()).color)
      await details.getByRole("button", { name: /Cancel transfer from warehouse/ }).click()
      await expect.poll(() => details.element().textContent).toContain("Weight5Thrust64Cargo space1 / 4")
      await expect.element(details.getByText("1.79 LY/turn")).toBeVisible()
      await expect.element(warehouse.getByText("Transfers")).not.toBeInTheDocument()
      expect(warehouse.getByRole("button", { name: "Metal", exact: true }).all()).toHaveLength(5)
    })
  })

  it.each([900, 1024, 1600])("should align the Warehouse and ship cargo actions and transfer lists at %i px", async (width) => {
    await page.viewport(width, 900)
    await BlockedCancellation.run()
    await page.mark("Compare both edges of the transfer lists", async () => {
      const shipList = details.getByRole("list")
      const warehouseList = warehouse.getByRole("list")
      await expect.element(shipList).toBeVisible()
      await expect.element(warehouseList).toBeVisible()
      const shipBounds = shipList.element().getBoundingClientRect()
      const warehouseBounds = warehouseList.element().getBoundingClientRect()
      expect(warehouseBounds.left).toBeCloseTo(shipBounds.left, 0)
      expect(warehouseBounds.right).toBeCloseTo(shipBounds.right, 0)
    })
    await page.mark("Compare the Send cargo and Receive cargo buttons above each list", async () => {
      for (const action of [send, receive]) {
        const shipButton = details.getByRole("button", action).element().getBoundingClientRect()
        const warehouseButton = warehouse.getByRole("button", action).element().getBoundingClientRect()
        expect(warehouseButton.left).toBeCloseTo(shipButton.left, 0)
        expect(warehouseButton.right).toBeCloseTo(shipButton.right, 0)
        expect(warehouseButton.height).toBe(shipButton.height)
      }
    })
  })

  it("should fit all 16 resources on one line below the transfer direction", async () => {
    await page.viewport(1280, 800)
    await SixteenResourceTransfer.run()
    await page.mark("Inspect one full transfer in the Warehouse", async () => {
      const row = warehouse.getByRole("listitem")
      const direction = row.getByText("To Transport")
      await expect.element(direction).toBeVisible()
      const icons = row.getByRole("img", { name: "Metal" }).all()
      expect(icons).toHaveLength(16)
      const bounds = row.element().getBoundingClientRect()
      const cancel = row.getByRole("button", { name: "Cancel transfer to transport, 16 metal" })
      expect(cancel.element().getBoundingClientRect().right).toBeLessThanOrEqual(warehouse.element().getBoundingClientRect().right)
      const first = icons[0]
      Assert.isDefined(first)
      const top = first.element().getBoundingClientRect().top
      expect(top).toBeGreaterThan(cancel.element().getBoundingClientRect().bottom)
      for (const icon of icons) {
        const rect = icon.element().getBoundingClientRect()
        expect(rect.top).toBe(top)
        expect(rect.width).toBeGreaterThan(0)
        expect(rect.right).toBeLessThanOrEqual(bounds.right)
      }
    })
  })

  it("should explain blocked cancellation at both ends until the replacement is canceled", async () => {
    await page.viewport(1280, 800)
    await CargoTransfers.run()
    await page.mark("Unload the Scout and compare travel times", async () => {
      await page.getByRole("button", { name: /Scout Mira/ }).click()
      await details.getByRole("button", send).click()
      await dialog.getByRole("combobox", { name: "To" }).click()
      await page.getByRole("option", { name: /Warehouse/ }).click()
      await metals.first().click()
      await expect.poll(() => source.element().textContent).toContain("2 turns → 1 turn")
      await submit.click()
      await expect.poll(() => details.element().textContent).toContain("Weight0.25Thrust16Cargo space0 / 1")
      await expect.element(details.getByText("4 LY/turn")).toBeVisible()
      await expect.element(details.getByText("1 turn", { exact: true })).toHaveStyle({ color: "rgb(253, 224, 71)" })
      await expect.element(details.getByRole("img", { name: "Empty cargo slot" })).toBeVisible()
    })
    await page.mark("Replace the metal without forwarding an incoming item", async () => {
      await details.getByRole("button", receive).click()
      await expect.element(dialog.getByRole("combobox", { name: "To" }).getByText("Scout")).toBeVisible()
      await expect.element(recipient.getByText("0/1")).toBeVisible()
      await dialog.getByRole("combobox", { name: "From" }).click()
      await page.getByRole("option", { name: /Warehouse/ }).click()
      await expect.element(source.getByRole("img", { name: "Metal committed incoming" })).toBeVisible()
      await metals.first().click()
      await expect.poll(() => recipient.element().textContent).toContain("1 turn → 2 turns")
      await submit.click()
      await expect.poll(() => details.element().textContent).toContain("Weight1.25Thrust16Cargo space1 / 1")
      await expect.element(details.getByText("1.79 LY/turn")).toBeVisible()
    })
    await page.mark("Unblock the original batch from the Warehouse", async () => {
      const cancel = details.getByRole("button", { name: /Cancel transfer to warehouse/ })
      await expect.element(cancel).toBeDisabled()
      await expect.element(cancel).toHaveAccessibleDescription("Not enough cargo space to cancel.")
      const warning = details.getByRole("button", { name: "Why can't I cancel this transfer?" })
      await warning.hover()
      await expect.element(warning).toHaveStyle({ cursor: "default" })
      await expect.element(page.getByRole("tooltip")).toHaveTextContent("Not enough cargo space to cancel.")
      const transfers = warehouse.getByRole("button", { name: /Cancel transfer/ })
      await expect.element(transfers.nth(0)).toHaveAccessibleName("Cancel transfer to scout, 1 metal")
      await expect.element(transfers.nth(1)).toHaveAccessibleName("Cancel transfer from scout, 1 metal")
      await expect.element(transfers.nth(1)).toBeDisabled()
      await warehouse.getByRole("button", { name: /Cancel transfer to scout/ }).click()
      await expect.element(cancel).toBeEnabled()
      await expect.element(warning).not.toBeInTheDocument()
      await cancel.click()
      await expect.element(details.getByText("Transfers")).not.toBeInTheDocument()
    })
  })

  it("should show zero capacity without cargo actions on a Colony ship", async () => {
    await page.viewport(1280, 850)
    await CargoTransfers.run()
    await page.mark("Inspect a ship with no cargo slots", async () => {
      await page.getByRole("button", { name: /Colony ship Mira/ }).click()
      await expect.poll(() => details.element().textContent).toContain("Cargo space0")
      await expect.element(details.getByRole("button", cargoAction)).not.toBeInTheDocument()
      await expect.element(details.getByRole("img", { name: "Empty cargo slot" })).not.toBeInTheDocument()
    })
  })

  it("should restrict transfers at a foreign planet to the player's ships and discard the draft", async () => {
    await page.viewport(1280, 850)
    await ForeignWarehouse.run()
    await page.mark("Inspect foreign inventories without controls", async () => {
      await expect.element(warehouse.getByRole("button", cargoAction)).not.toBeInTheDocument()
      await page.getByRole("button", { name: /Transport Nova/ }).click()
      await expect.element(details.getByRole("button", cargoAction)).not.toBeInTheDocument()
    })
    await page.mark("Move cargo between owned ships only", async () => {
      await page.getByRole("button", { name: /Scout Mira/ }).click()
      await details.getByRole("button", send).click()
      await dialog.getByRole("combobox", { name: "To" }).click()
      await expect.poll(() => page.getByRole("option").all()).toHaveLength(1)
      await page.getByRole("option", { name: /Transport/ }).click()
      await metals.first().click()
      await expect.poll(() => source.element().textContent).toContain("Mass 0.25")
      await expect.poll(() => recipient.element().textContent).toContain("Mass 6")
      await dialog.getByRole("button", { name: "Cancel" }).click()
      await expect.element(details.getByText("Transfers")).not.toBeInTheDocument()
      await expect.element(details.getByText("2 turns")).toBeVisible()
    })
  })
})
