import { Assert } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { extractSuccess } from "#testing/extractSuccess.ts"
import { insertGameShips } from "./gameShips.ts"

describe("Ship storage", () => {
  it("should preserve distinct ships at a foreign planet, at a star and in transit between bodies", async () => {
    // Arrange
    await using db = await createIntegrationTestDb()
    const services = await createApiStub({ db })
    using server = new ApiServer(services)
    const alice = await server.createClient({ authenticated: true })
    const bob = await server.createClient({ authenticated: true })
    const { createdGameId: gameId } = await alice.client.games.create.mutate({
      configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
    })
    await bob.client.games.join.mutate({ gameId })
    await alice.client.games.startGame.mutate({ gameId })
    const view = await alice.client.gameplay.getPlayerView.query({ gameId })
    const bobId = PlayerId.create(bob.account.id)
    const system = view.galaxy.systems.find(({ planets }) => planets.some(({ ownerPlayerId }) => ownerPlayerId === bobId))
    Assert.isDefined(system)
    const home = system.planets.find(({ ownerPlayerId }) => ownerPlayerId === bobId)
    Assert.isDefined(home)
    const ownerPlayerId = view.player.id
    const planet = BodyRef.planet({ planetId: home.id })
    const star = BodyRef.star({ starId: system.star.id })
    const scout = { ownerPlayerId, type: ShipType.SCOUT, navigation: NavigationState.stationed({ at: planet }) }
    const ships = [
      createShipStub(scout),
      createShipStub(scout),
      createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: NavigationState.stationed({ at: star }) }),
      createShipStub({ ownerPlayerId, navigation: NavigationState.inTransit({ origin: planet, destination: star }) }),
      createShipStub({ ownerPlayerId, navigation: NavigationState.inTransit({ origin: star, destination: planet }) }),
    ]

    // Act
    extractSuccess(
      await services.createTransaction(async (tx) => {
        await insertGameShips(gameId, ships, tx)
      }),
    )
    const reopened = await bob.client.gameplay.getPlayerView.query({ gameId })

    // Assert
    expect(reopened.ships).toHaveLength(7)
    expect(reopened.ships).toStrictEqual(expect.arrayContaining([...view.ships, ...ships]))
  })
})
