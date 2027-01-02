import { noop } from "@guillaume-docquier/tools-ts"
import { type ReactElement, useState } from "react"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { GalaxyViews } from "../galaxy/GalaxyPage.tsx"
import {
  createPlayGameContextStub,
  createShipViewStub,
  unknownPlanet,
  unknownStar,
  visiblePlanet,
  visibleStar,
} from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"

const sol = createStarStub({ name: "Sol", coordinates: "01:02:00", x: 20, y: 20 })
const terra = createPlanetStub({ name: "Terra", coordinates: "01:02:01", x: 20.00008, y: 20 })
const iris = createStarStub({ name: "Iris", coordinates: "04:05:00", x: 27, y: 20 })
const juno = createPlanetStub({ name: "Juno", coordinates: "04:05:03", x: 27.0001, y: 20 })
const rhea = createPlanetStub({ name: "Rhea", coordinates: "04:05:04", x: 27.0002, y: 20 })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: visibleStar(sol), planets: [visiblePlanet(terra)] },
      { star: unknownStar(iris), planets: [unknownPlanet(juno), unknownPlanet(rhea)] },
    ],
  },
})
const ship = createShipViewStub({
  ownerPlayerId: context.worldView.player.id,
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
      worldView={{ ...context.worldView, ships: [ship] }}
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
  await page.getByRole("button", { name: "Move", exact: true }).click()
  await input.fill(hidden)
  await expect.element(page.getByText("No matching options")).toBeVisible()
  await input.fill(coordinates)
  await page.getByRole("option", { name: `${label} (${coordinates})` }).click()
  await expect.element(input).toHaveValue(`${label} (${coordinates})`)
  await expect.element(page.getByText("7.00 LY")).toBeVisible()
}

describe("Moves by public coordinates", () => {
  it("should distinguish unknown planets by their full coordinates in a narrow Hangar", async () => {
    await page.viewport(768, 900)
    await renderApplicationPage(<MoveView hangar onSubmit={noop} />)
    const transport = page.getByRole("button", { name: /Transport Alice/ })
    const details = page.getByRole("region", { name: "Ship details" })
    await page.mark("Compare unknown planets in one system", async () => {
      await transport.click()
      await details.getByRole("button", { name: "Move", exact: true }).click()
      await details.getByRole("combobox", { name: "Destination" }).fill("04:05")
      for (const name of ["Unknown planet (04:05:03)", "Unknown planet (04:05:04)"]) {
        const option = page.getByRole("option", { name })
        await expect.element(option).toBeVisible()
        const label = option.getByText(name, { exact: true }).element()
        expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth)
        expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
      }
    })
    await page.mark("Identify the second planet in the preview and the Hangar", async () => {
      await page.getByRole("option", { name: "Unknown planet (04:05:04)" }).click()
      const preview = details.getByText("Unknown planet (04:05:04)", { exact: true })
      const pill = transport.getByText("→ Unknown planet (04:05:04)")
      for (const label of [preview, pill]) {
        await expect.element(label).toBeVisible()
        expect(label.element().scrollWidth).toBeLessThanOrEqual(label.element().clientWidth)
      }
    })
  })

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
      await expect.element(details.getByRole("button", { name: "Move", exact: true })).toHaveAttribute("aria-expanded", "false")
      await expect.element(details.getByText(label)).not.toBeInTheDocument()
    })
  })
})
