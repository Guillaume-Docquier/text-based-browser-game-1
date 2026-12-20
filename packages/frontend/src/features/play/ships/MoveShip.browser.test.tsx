import { noop } from "@guillaume-docquier/tools-ts"
import { type ReactElement, useState } from "react"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { GalaxyViews } from "../galaxy/GalaxyPage.tsx"
import { createPlayGameContextStub, unknownPlanet, unknownStar, visiblePlanet, visibleStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"

const sol = createStarStub({ name: "Sol", coordinates: "01:02:00", x: 20, y: 20 })
const terra = createPlanetStub({ name: "Terra", coordinates: "01:02:01", x: 20.00008, y: 20 })
const iris = createStarStub({ name: "Iris", coordinates: "04:05:00", x: 27, y: 20 })
const juno = createPlanetStub({ name: "Juno", coordinates: "04:05:03", x: 27.0001, y: 20 })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: visibleStar(sol), planets: [visiblePlanet(terra, sol.id)] },
      { star: unknownStar(iris), planets: [unknownPlanet(juno, iris.id)] },
    ],
  },
})
const ship = createShipStub({
  ownerPlayerId: context.playerView.player.id,
  x: terra.x,
  y: terra.y,
  navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) }),
})
const targets = [
  { label: "Unknown planet", coordinates: "04:05:03", hidden: "Juno", ref: BodyRef.planet({ planetId: juno.id }) },
  { label: "Unknown star", coordinates: "04:05:00", hidden: "Iris", ref: BodyRef.star({ starId: iris.id }) },
]

function MoveView({ hangar, onSubmit }: { hangar: boolean; onSubmit: (details: OrderDetails) => void }): ReactElement {
  const [orders, setOrders] = useState<Order[]>([])
  const [turnEndsAt] = useState(() => new Date(Date.now() + 3_600_000).toISOString())
  return (
    <PlayGameContextProvider
      {...context}
      playerView={{ ...context.playerView, ships: [ship] }}
      turnState={{ ...context.turnState, turnEndsAt }}
      ordersForTurn={{ ...context.ordersForTurn, orders }}
    >
      <div className="flex h-screen">
        <GalaxyViews
          planetId={hangar ? terra.id : undefined}
          shipId={ship.id}
          onChangePlanet={noop}
          actions={{
            submit: {
              error: null,
              isPending: false,
              submit: (details) => {
                onSubmit(details)
                if (details.type === OrderType.MOVE_SHIP) {
                  setOrders([createMoveShipOrderStub({ ...details, playerId: ship.ownerPlayerId, cost: 35 })])
                }
              },
            },
            cancel: {
              error: null,
              isPending: false,
              cancel: () => {
                setOrders([])
              },
            },
          }}
        />
      </div>
    </PlayGameContextProvider>
  )
}

async function selectDestination(hidden: string, coordinates: string, label: string): Promise<void> {
  const input = page.getByRole("combobox", { name: "Destination" })
  await page.getByRole("radio", { name: "Move" }).click()
  await input.fill(hidden)
  await expect.element(page.getByText("No matching options")).toBeVisible()
  await input.fill(coordinates)
  await page.getByRole("option", { name: `${label} (${coordinates})` }).click()
  await expect.element(input).toHaveValue(`${label} (${coordinates})`)
  await expect.element(page.getByText("7.00 LY")).toBeVisible()
}

describe("Moves by public coordinates", () => {
  it.each(targets)("should submit a move to $label from the Hangar", async ({ label, coordinates, hidden, ref }) => {
    await page.viewport(1280, 900)
    let submitted: OrderDetails | undefined
    await renderApplicationPage(
      <MoveView
        hangar
        onSubmit={(order) => {
          submitted = order
        }}
      />,
    )
    const transport = page.getByRole("button", { name: /Transport Alice/ })
    const pill = transport.getByText(`→ ${label} (${coordinates})`)
    await page.mark("Find the destination without its hidden name", async () => {
      await transport.click()
      await selectDestination(hidden, coordinates, label)
      await expect.element(pill).toBeVisible()
    })
    await page.mark("Keep the same public label in the order and the Hangar", async () => {
      await page.getByRole("button", { name: "Submit move" }).click()
      expect(submitted).toStrictEqual({ type: OrderType.MOVE_SHIP, shipId: ship.id, destination: ref })
      await expect.element(page.getByRole("region", { name: "Ship details" }).getByText(`${label} (${coordinates})`)).toBeVisible()
      await expect.element(pill).toBeVisible()
    })
  })

  it.each(targets)("should submit a move to $label from the Star System", async ({ label, coordinates, hidden, ref }) => {
    await page.viewport(1280, 900)
    let submitted: OrderDetails | undefined
    await renderApplicationPage(
      <MoveView
        hangar={false}
        onSubmit={(order) => {
          submitted = order
        }}
      />,
    )
    const details = page.getByRole("region", { name: "Ship details" })
    await page.mark("Choose a destination while the ship is still stationed", async () => {
      await expect.element(details.getByText("Stationed")).toBeVisible()
      await selectDestination(hidden, coordinates, label)
    })
    await page.mark("Check both endpoints and cancel the order", async () => {
      await details.getByRole("button", { name: "Submit move" }).click()
      expect(submitted).toStrictEqual({ type: OrderType.MOVE_SHIP, shipId: ship.id, destination: ref })
      await expect.element(details.getByText(label)).toBeVisible()
      await expect.element(details.getByRole("link", { name: "01:02:01" })).toBeVisible()
      await expect.element(details.getByRole("link", { name: coordinates })).toBeVisible()
      await details.getByRole("button", { name: "Cancel move" }).click()
      await expect.element(details.getByRole("radio", { name: "Move" })).not.toBeChecked()
      await expect.element(details.getByText(label)).not.toBeInTheDocument()
    })
  })
})
