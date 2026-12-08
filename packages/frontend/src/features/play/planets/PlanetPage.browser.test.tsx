import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { BUILDING_DEFINITIONS } from "shared/game-rules/buildingDefinitions.ts"
import { OrderIdSchema } from "shared/game-rules/Order.ts"
import { describe, expect, it } from "vitest"
import { page, type Locator } from "vitest/browser"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import { observedPlanetStub, unknownPlanetStub } from "../observation.stub.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { PlanetPage } from "./PlanetPage.tsx"

describe("PlanetPage", () => {
  describe("passive income", () => {
    const owner = createPlayerStub().id
    const colony = observedPlanetStub({ id: "colony", ownerPlayerId: owner, area: 4 })
    const neighbor = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Bob" })
    const remembered = { ...observedPlanetStub({ id: "remembered", ownerPlayerId: neighbor.id }), observation: "remembered" as const }
    const unclaimed = observedPlanetStub({ id: "unclaimed" })
    const unknown = unknownPlanetStub(observedPlanetStub({ id: "unknown" }))
    const commandCenter = createBuildingStub({ planetId: colony.id })
    const buildings = [
      commandCenter,
      createBuildingStub({ planetId: colony.id, type: BuildingType.TRADE_CENTER, site: 1 }),
      createBuildingStub({ planetId: colony.id, type: BuildingType.MINE, site: 2 }),
      createBuildingStub({ planetId: remembered.id, type: BuildingType.TRADE_CENTER }),
      createBuildingStub({ planetId: unclaimed.id, type: BuildingType.TRADE_CENTER }),
    ]

    it.each([
      { planet: colony, expected: "0.3 credits per turn" },
      { planet: remembered, expected: "0.1 credits per turn" },
      { planet: unclaimed, expected: "0 credits per turn" },
      { planet: unknown, expected: "Unknown" },
    ])("should show $expected for $planet.id using its observed buildings and owner", async ({ planet, expected }) => {
      const context = createPlayGameContextStub({
        galaxy: { systems: [{ star: createStarStub(), planets: [colony, remembered, unclaimed, unknown] }] },
      })
      const scope = { gameId: context.playerView.gameId, turn: 1, playerId: owner }
      await renderApplicationPage(
        <PlayGameContextProvider
          {...context}
          gameDetails={{ ...context.gameDetails, players: [...context.gameDetails.players, neighbor] }}
          playerView={{ ...context.playerView, buildings }}
          buildingDefinitions={{
            ...BUILDING_DEFINITIONS,
            TRADE_CENTER: { ...BUILDING_DEFINITIONS.TRADE_CENTER, income: 0.1 },
            MINE: { ...BUILDING_DEFINITIONS.MINE, income: 0.2 },
          }}
          privatePlanning={{
            ...scope,
            orders: [
              {
                ...scope,
                id: OrderIdSchema.parse("00000000-0000-4000-8000-000000000010"),
                payload: { type: "construction", buildingId: commandCenter.id, buildingType: BuildingType.TRADE_CENTER, site: 3 },
              },
            ],
            settings: { mineOutputs: [] },
          }}
        >
          <PlanetPage planetId={planet.id} />
        </PlayGameContextProvider>,
      )
      await page.mark("Read passive income for this planet before the planned trade center is built", async () => {
        const attributes = page.getByRole("region", { name: "Planet attributes" })
        await expect.element(attributes.getByRole("definition").last()).toHaveTextContent(expected)
      })
    })
  })

  it("should mark refinery inputs and projected output only while that refinery's draft is open", async () => {
    const { data, planet } = createInventoryPlayContextStub()
    const buildings = [0, 1].map((site) => createBuildingStub({ planetId: planet.id, type: BuildingType.REFINERY, site }))
    await renderApplicationPage(
      <PlayGameContextProvider
        {...data}
        playerView={{
          ...data.playerView,
          galaxy: { systems: [{ star: createStarStub(), planets: [{ ...planet, area: 2 }] }] },
          buildings,
        }}
      >
        <PlanetPage planetId={planet.id} />
      </PlayGameContextProvider>,
    )
    const warehouse = page.getByRole("region", { name: "Colony warehouse", exact: true })
    const first = warehouse.getByRole("listitem").filter({ hasText: "Metal first" })
    const output = warehouse.getByRole("listitem").filter({ hasText: "Incoming alloy" })
    const choose = (id: string): Locator => page.getByRole("checkbox", { name: "Refine Metal " + id })
    await page.mark("Mark the first input before there are enough metals for the recipe", async () => {
      await page.getByRole("button", { name: "Hex 1, Refinery" }).click()
      await choose("first").click()
      await expect.element(first.getByText("Draft · Committed to refining at Hex 1")).toBeVisible()
      await expect.element(output).not.toBeInTheDocument()
    })
    await page.mark("Complete the recipe and inspect the public incoming alloy", async () => {
      for (const id of ["second", "third", "fourth"]) {
        await choose(id).click()
      }
      await page.getByRole("combobox", { name: "Alloy output" }).selectOptions("public")
      await expect.element(output.getByText("Public", { exact: true })).toBeVisible()
      await expect.element(output.getByText("Draft · Incoming alloy from refining at Hex 1")).toBeVisible()
      await expect.element(output.getByText("Unavailable this turn")).toBeVisible()
      await expect.element(page.getByRole("checkbox", { name: /^Release Alloy/ })).not.toBeInTheDocument()
    })
    await page.mark("Open the second refinery and see the same metals available again", async () => {
      await page.getByRole("button", { name: "Hex 2, Refinery" }).click()
      await expect.element(output).not.toBeInTheDocument()
      await expect.element(first.getByText("Available", { exact: true })).toBeVisible()
      await expect.element(choose("first")).not.toBeChecked()
    })
  })

  it("should show a first ship launch only in its own hangar", async () => {
    const context = createPlayGameContextStub()
    const playerId = context.playerView.player.id
    const home = observedPlanetStub({ id: "home", ownerPlayerId: playerId })
    const outpost = observedPlanetStub({ id: "outpost", ownerPlayerId: playerId })
    const localYard = createBuildingStub({ planetId: home.id, type: "SHIPYARD" })
    const remoteYard = createBuildingStub({ planetId: outpost.id, type: "SHIPYARD" })
    const playerView = {
      ...context.playerView,
      buildings: [localYard, remoteYard],
      galaxy: { systems: [{ star: createStarStub(), planets: [home, outpost] }] },
    }
    const scope = { gameId: playerView.gameId, playerId, turn: 1 }
    await renderApplicationPage(
      <PlayGameContextProvider
        {...context}
        playerView={playerView}
        turnState={{ ...context.turnState, turnEndsAt: new Date(Date.now() + 3600000).toISOString() }}
        privatePlanning={{
          ...scope,
          settings: { mineOutputs: [] },
          orders: [
            {
              ...scope,
              id: OrderIdSchema.parse("00000000-0000-4000-8000-000000000009"),
              payload: { type: "shipbuilding", buildingId: remoteYard.id, shipType: "TRANSPORT" },
            },
          ],
        }}
      >
        <PlanetPage planetId={home.id} />
      </PlayGameContextProvider>,
    )
    const hangar = page.getByRole("region", { name: "Hangar" })
    await page.mark("The other colony's accepted transport stays at its own planet", async () => {
      await expect.element(hangar.getByText("No visible ships stationed here.")).toBeVisible()
      await expect.element(hangar.getByRole("group", { name: "Planned transport" })).not.toBeInTheDocument()
    })
    await page.mark("The first local draft appears without ship controls and closes with its editor", async () => {
      const yard = page.getByRole("button", { name: "Hex 1, Shipyard" })
      await yard.click()
      await page.getByRole("combobox", { name: "Ship to build" }).selectOptions("SCOUT")
      await expect.element(hangar.getByRole("group", { name: "Draft scout" })).toBeVisible()
      await expect.element(hangar.getByRole("button")).not.toBeInTheDocument()
      await yard.click()
      await expect.element(hangar.getByText("No visible ships stationed here.")).toBeVisible()
    })
  })

  it("should meet PV-0002 When a planet view opens, the player can identify the planet by name and coordinates and inspect its available ownership, biome, size, area, metal production and remaining deposit alongside space for its surface.", async () => {
    const player = createPlayerStub()
    const planet = observedPlanetStub({
      name: "Atlas",
      coordinates: "45:16:05",
      ownerPlayerId: player.id,
      biome: PlanetBiome.METALLIC,
      area: 5,
      metalProduction: 2,
      remainingMetalDeposit: 14,
    })
    const context = createPlayGameContextStub({ galaxy: { systems: [{ star: createStarStub({ name: "Rigel" }), planets: [planet] }] } })
    await renderApplicationPage(
      <PlayGameContextProvider {...context}>
        <PlanetPage planetId={planet.id} />
      </PlayGameContextProvider>,
    )

    await page.mark("Read the planet's attributes beside its surface", async () => {
      const view = page.getByRole("article", { name: "Atlas" })
      await expect.element(view.getByRole("heading", { name: "Atlas", level: 1 })).toBeVisible()
      await expect.element(view.getByRole("region", { name: "Planet surface" }).getByRole("img", { name: "Atlas" })).toBeVisible()
      const attributes = view.getByRole("region", { name: "Planet attributes" })
      expect(
        attributes
          .getByRole("term")
          .all()
          .map((term) => term.element().textContent),
      ).toStrictEqual([
        "Coordinates",
        "Observation",
        "Owner",
        "Biome",
        "Size",
        "Area",
        "Metal production per mine per turn",
        "Remaining metal deposit",
        "Passive credit income",
      ])
      expect(
        attributes
          .getByRole("definition")
          .all()
          .map((value) => value.element().textContent),
      ).toStrictEqual(["45:16:05", "Current vision", "Alice", "Metallic", "Small", "5 slots", "2", "14", "0 credits per turn"])
    })
    const bounds = (region: string): DOMRect => page.getByRole("region", { name: region, exact: true }).element().getBoundingClientRect()
    await page.mark("Read the three planet panels above the hangar and warehouse on a desktop", async () => {
      await page.viewport(1440, 900)
      expect(bounds("Planet attributes").right).toBeLessThanOrEqual(bounds("Planet surface").left)
      expect(bounds("Planet surface").right).toBeLessThanOrEqual(bounds("Area details").left)
      expect(bounds("Area details").bottom).toBeLessThanOrEqual(bounds("Hangar").top)
      expect(bounds("Hangar").right).toBeLessThanOrEqual(bounds("Warehouse").left)
    })
    await page.mark("Read each section at full width on a narrow screen", async () => {
      await page.viewport(390, 844)
      expect(bounds("Planet attributes").bottom).toBeLessThanOrEqual(bounds("Planet surface").top)
      expect(bounds("Planet surface").bottom).toBeLessThanOrEqual(bounds("Area details").top)
      expect(bounds("Area details").bottom).toBeLessThanOrEqual(bounds("Hangar").top)
      expect(bounds("Hangar").bottom).toBeLessThanOrEqual(bounds("Warehouse").top)
      expect(bounds("Planet surface").right).toBeLessThanOrEqual(390)
    })
  })
})
