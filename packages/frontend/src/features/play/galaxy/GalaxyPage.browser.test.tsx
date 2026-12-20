import { Assert, Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import { composeStories } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { Button } from "@/components/button.tsx"
import { distanceFromMapCenter, starHitArea } from "@/testing/mapGeometry.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createPlayGameContextStub, passingShip, visibleSystem } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import * as stories from "./GalaxyPage.stories.tsx"
import { GalaxyViews } from "./GalaxyPage.tsx"

const { Interactive } = composeStories(stories, {
  decorators: [
    (Story): ReactElement => (
      <div>
        <Button>Outside map</Button>
        <Story />
      </div>
    ),
  ],
})

describe("Galaxy page camera", () => {
  it("should preserve Galaxy zoom and the centered star after a Star System round trip", async () => {
    await page.viewport(900, 800)
    await Interactive.run()
    await page.getByRole("button", { name: "Outside map" }).click()
    const map = page.getByRole("group", { name: "Galaxy map" })
    const star = page.getByRole("button", { name: "View Sol Star System" })
    const starWidth = (): number => starHitArea(star.element()).getBoundingClientRect().width
    const initialWidth = starWidth()
    let zoomedWidth = 0

    await page.mark("Zoom the Galaxy and open a Star System", async () => {
      await userEvent.wheel(map, { delta: { y: -200 } })
      await expect.poll(starWidth).toBeGreaterThan(initialWidth)
      zoomedWidth = starWidth()
      await star.click()
      await expect.element(page.getByRole("group", { name: "Sol Star System map" })).toBeVisible()
    })

    await page.mark("Return and wait for the system exit to complete", async () => {
      await page.getByRole("button", { name: "Return to Galaxy from Sol" }).click()
      await expect.element(page.getByRole("heading", { name: "Galaxy", exact: true })).toBeVisible()
      await expect.element(page.getByRole("group", { name: "Sol Star System map" })).not.toBeInTheDocument()
      expect(starWidth()).toBeCloseTo(zoomedWidth)
      expect(distanceFromMapCenter(map.element(), starHitArea(star.element()))).toBeLessThan(1)
    })
  })
})

describe("Galaxy page visibility", () => {
  it("should open an unknown star and display only its public system geography", async () => {
    await page.viewport(900, 800)
    await Interactive.run()
    await page.getByRole("button", { name: "Outside map" }).click()
    const star = page.getByRole("button", { name: "Unknown star", exact: true })
    await page.mark("Select a star without seeing its name or coordinates", async () => {
      expect(star.element().querySelector("title")?.textContent).toBe("Unknown star")
      await star.click()
    })
    await page.mark("Read the system header and find its unnamed planet", async () => {
      await expect.element(page.getByRole("heading", { name: "Unknown star", exact: true })).toBeVisible()
      await expect.element(page.getByText("Coordinates: 65:24:00")).toBeVisible()
      await expect.element(page.getByText("1 Star | 1 planet")).toBeVisible()
      await expect.element(page.getByRole("button", { name: "Unknown planet", exact: true })).toBeVisible()
    })
  })

  it("should follow pinned ship coordinates from a trip to its origin system and from a station to the planet surface", async () => {
    await page.viewport(900, 800)
    await Interactive.run()
    const details = page.getByRole("region", { name: "Ship details" })
    await page.mark("Inspect the trip to an unknown planet and open the origin system", async () => {
      await page.getByRole("button", { name: /Transport, Alice, In transit/ }).click()
      await expect.element(details.getByText("Unknown planet")).toBeVisible()
      await expect.element(details.getByRole("link", { name: "65:24:01" })).toBeVisible()
      await details.getByRole("link", { name: "01:02:00" }).click()
      await expect.element(page.getByRole("heading", { name: "Sol", exact: true })).toBeVisible()
    })
    await page.mark("Open the stationed transport's planet", async () => {
      await page.getByRole("button", { name: /Transport, Alice, Terra/ }).click()
      await details.getByRole("link", { name: "01:02:01" }).click()
      await expect.element(page.getByRole("region", { name: "Planet surface" })).toBeVisible()
      await expect.element(page.getByRole("heading", { name: "Terra", exact: true })).toBeVisible()
    })
  })

  it.each(["Galaxy map", "Sol Star System map"])(
    "should show the headings of passing ships, hide their routes and remove lost ships on the %s",
    async (mapName) => {
      await page.viewport(900, 800)
      await renderApplicationPage(<PassingShips system={mapName === "Sol Star System map"} />)
      const map = page.getByRole("group", { name: mapName })
      const ships = map.getByRole("button", { name: "Transport, Leo, In transit" })
      const details = page.getByRole("region", { name: "Ship details" })
      await page.mark("Check clockwise marker tips without routes", async () => {
        await expect.element(ships.first()).toBeVisible()
        expect(ships.all().map((ship) => markerDirection(ship.element()))).toStrictEqual([
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ])
        expect(map.element().querySelector("line[stroke-dasharray], line[stroke-opacity='0.45']")).toBeNull()
      })
      await page.mark("Read only the status and public attributes", async () => {
        await ships.last().hover()
        await expect.element(details.getByText("Unknown", { exact: true })).toBeVisible()
        expect(details.getByText("???", { exact: true }).all()).toHaveLength(2)
        await expect.element(details.getByRole("link")).not.toBeInTheDocument()
        await ships.last().click()
        await expect.element(ships.last()).toHaveAttribute("aria-pressed", "true")
      })
      await page.mark("Remove pinned details with the ships", async () => {
        await page.getByRole("button", { name: "Lose sight" }).click()
        await expect.element(map).toBeVisible()
        await expect.element(ships.first()).not.toBeInTheDocument()
        await expect.element(details).not.toBeInTheDocument()
      })
    },
  )
})

function markerDirection(ship: Element): number[] {
  const path = ship.querySelector("path")
  Assert.isDefined(path)
  const matrix = path.getScreenCTM()
  Assert.isDefined(matrix)
  const tip = path.getPointAtLength(0).matrixTransform(matrix)
  const box = ship.getBoundingClientRect()
  return [Math.round(((tip.x - box.x) / box.width) * 2) - 1, Math.round(((tip.y - box.y) / box.height) * 2) - 1]
}

const context = createPlayGameContextStub()
const opponent = createPlayerStub({ alias: "Leo" })
const star = createStarStub({ name: "Sol", x: 50, y: 50 })
const planet = createPlanetStub({ name: "Terra", ownerPlayerId: context.playerView.player.id, x: 50.00005, y: 50 })
const galaxy = { systems: [visibleSystem({ star, planets: [planet] })] }
function PassingShips({ system }: { system: boolean }): ReactElement {
  const [visible, setVisible] = useState(true)
  const distance = system ? Distance.in(Distance.create(8, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS) : 1.8
  const ships = [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [270, -1, 0],
  ].map(([angle, dx, dy]) =>
    passingShip(createShipStub({ ownerPlayerId: opponent.id, x: star.x + dx * distance, y: star.y + dy * distance }), angle),
  )
  return (
    <PlayGameContextProvider
      {...context}
      gameDetails={{ ...context.gameDetails, players: [...context.gameDetails.players, opponent] }}
      playerView={{ ...context.playerView, galaxy, ships: visible ? ships : [] }}
    >
      <Button
        onClick={() => {
          setVisible(false)
        }}
      >
        Lose sight
      </Button>
      <div className="flex size-150">
        <GalaxyViews starId={system ? star.id : undefined} planetId={undefined} onChangePlanet={noop} />
      </div>
    </PlayGameContextProvider>
  )
}
