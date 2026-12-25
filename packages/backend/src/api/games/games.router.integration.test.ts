import { Assert, Datetime, Time, UnitOfTime, branded, UInt32 } from "@guillaume-docquier/tools-ts"
import { createGameConfigurationStub } from "shared/domain/games/GameConfiguration.stub.ts"
import { MAX_NB_SEATS } from "shared/domain/games/GameConfiguration.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { PlanetPreset } from "shared/domain/world/planets/PlanetPreset.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import { describe, expect, it } from "vitest"
import { createApiStub } from "#api/createApi.stub.ts"
import { CreateGameError, CreateGameErrorResponses } from "#api/games/createGame.error.ts"
import type { GameDetailsPlayer } from "#api/games/GameDetails.ts"
import { GetGameByIdError, GetGameByIdErrorResponses } from "#api/games/getGameById.error.ts"
import { JoinGameError, JoinGameErrorResponses } from "#api/games/joinGame.error.ts"
import { LeaveGameError, LeaveGameErrorResponses } from "#api/games/leaveGame.error.ts"
import { StartGameError, StartGameErrorResponses } from "#api/games/startGame.error.ts"
import { ControlledClock } from "#lib/ControlledClock.ts"
import { ApiServer } from "#testing/ApiServer.ts"
import { createIntegrationTestDb } from "#testing/createIntegrationTestDb.ts"
import { readTurnState } from "#testing/subscribeToTrpc.ts"

describe("games.router", () => {
  describe("getListings", () => {
    it("should get game listings when anonymous", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))

      const anonymous = await apiServer.createClient({ authenticated: false })

      const creator = await apiServer.createClient({ authenticated: true })
      const newGameSettings = createGameConfigurationStub()
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: newGameSettings })

      // Act
      const getGameListingsResult = await anonymous.client.games.getListings.query()

      // Assert
      expect(getGameListingsResult).toStrictEqual<typeof getGameListingsResult>([
        {
          id: createdGameId,
          createdAt: expect.any(String),
          endedAt: null,
          hasJoined: false,
          startedAt: null,
          status: GameStatus.WAITING_FOR_PLAYERS,
          name: newGameSettings.name,
          nbPlayers: 1,
          nbSeats: newGameSettings.nbSeats,
        },
      ])
    })

    it("should get game listings when authenticated", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))

      const creator = await apiServer.createClient({ authenticated: true })
      const joinedGameSettings = createGameConfigurationStub({ name: "Joined game" })
      const { createdGameId: joinedGameId } = await creator.client.games.create.mutate({ configuration: joinedGameSettings })

      const otherCreator = await apiServer.createClient({ authenticated: true })
      const notJoinedGameSettings = createGameConfigurationStub({ name: "Not joined game" })
      const { createdGameId: notJoinedGameId } = await otherCreator.client.games.create.mutate({ configuration: notJoinedGameSettings })

      // Act
      const getGameListingsResult = await creator.client.games.getListings.query()

      // Assert
      expect(getGameListingsResult).toStrictEqual<typeof getGameListingsResult>([
        {
          id: notJoinedGameId,
          createdAt: expect.any(String),
          endedAt: null,
          hasJoined: false,
          startedAt: null,
          status: GameStatus.WAITING_FOR_PLAYERS,
          name: notJoinedGameSettings.name,
          nbPlayers: 1,
          nbSeats: notJoinedGameSettings.nbSeats,
        },
        {
          id: joinedGameId,
          createdAt: expect.any(String),
          endedAt: null,
          hasJoined: true,
          startedAt: null,
          status: GameStatus.WAITING_FOR_PLAYERS,
          name: joinedGameSettings.name,
          nbPlayers: 1,
          nbSeats: joinedGameSettings.nbSeats,
        },
      ])
    })
  })
  describe("startGame", () => {
    it("should reject starting a game as an account that has not joined", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const nonPlayer = await apiServer.createClient({ authenticated: true })
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })

      // Act
      const startGame = nonPlayer.client.games.startGame.mutate({ gameId: createdGameId })

      // Assert
      await expect(startGame).rejects.toMatchObject({ data: { code: "FORBIDDEN" } })
    })

    it("should generate a deterministic galaxy from the game's seed", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true, id: "7f80447c-442a-4229-8d52-39b675b3e80c" })
      const { createdGameId } = await player.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed: 1234 }),
      })

      // Act
      await player.client.games.startGame.mutate({ gameId: createdGameId })
      const worldView = await player.client.gameplay.getWorldView.query({ gameId: createdGameId })

      // Assert
      expect(worldView.galaxy.systems.length).toBeGreaterThan(500)
      expect(worldView.galaxy.systems.flatMap(({ planets }) => planets).length).toBeGreaterThan(1500)
      expect(
        worldView.galaxy.systems
          .find(({ star }) => star.id === "cb06e903-c435-5823-b2ae-980c25b8367b")
          ?.planets.find(({ id }) => id === "cd2c40c4-0233-5b79-9d85-2ad751dff9e9"),
      ).toStrictEqual({
        coordinates: "43:42:45",
        x: 32.11537918975997,
        y: 44.60929634145043,
        id: "cd2c40c4-0233-5b79-9d85-2ad751dff9e9",
        state: ObservationState.UNKNOWN,
        size: PlanetSize.LARGE,
        areaMin: 13,
        areaMax: 19,
      })

      const allStars = worldView.galaxy.systems.map(({ star }) => star)
      expect(new Set(allStars.map((star) => star.coordinates)).size).toStrictEqual(allStars.length)
      expect(new Set(allStars.map((star) => star.id)).size).toStrictEqual(allStars.length)

      const allPlanets = worldView.galaxy.systems.flatMap(({ planets }) => planets)
      expect(new Set(allPlanets.map((planet) => planet.coordinates)).size).toStrictEqual(allPlanets.length)
      expect(new Set(allPlanets.map((planet) => planet.id)).size).toStrictEqual(allPlanets.length)

      expect(worldView.galaxy).toMatchSnapshot()
    })

    it("should start a game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const clock = new ControlledClock()
      using apiServer = new ApiServer(await createApiStub({ db, clock }))
      const player = await apiServer.createClient({ authenticated: true })

      const newGameSettings = createGameConfigurationStub({ turnIntervalSeconds: 60 })
      const { createdGameId } = await player.client.games.create.mutate({ configuration: newGameSettings })

      // Act
      const startGameResult = await player.client.games.startGame.mutate({ gameId: createdGameId })
      const lobby = await player.client.games.getDetails.query({ gameId: createdGameId })
      const turnState = await readTurnState(player.client, createdGameId)

      // Assert
      expect(startGameResult).toBeUndefined()
      expect(lobby.status).toBe(GameStatus.IN_PROGRESS)
      expect(lobby.startedAt).toBe(clock.now().toISOString())
      expect(turnState.turnEndsAt).toBe(
        Datetime.increment({
          date: clock.now(),
          time: Time.create(newGameSettings.turnIntervalSeconds, UnitOfTime.SECONDS),
        }).toISOString(),
      )
    })

    it("should start each player with their own home in vision and all of Sol explored", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))

      const creator = await apiServer.createClient({ authenticated: true })
      const firstOpponent = await apiServer.createClient({ authenticated: true })
      const secondOpponent = await apiServer.createClient({ authenticated: true })
      const players = [creator, firstOpponent, secondOpponent]

      const { createdGameId: gameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 3, mapGenerationSeed: 1 }),
      })
      await firstOpponent.client.games.join.mutate({ gameId })
      await secondOpponent.client.games.join.mutate({ gameId })

      // Act
      await creator.client.games.startGame.mutate({ gameId })
      const views = await Promise.all(
        players.map(async ({ client }) => {
          const { galaxy, ...view } = await client.gameplay.getWorldView.query({ gameId })
          const ownedPlanets = galaxy.systems
            .flatMap(({ planets }) => planets)
            .filter((planet) => planet.state !== ObservationState.UNKNOWN)
            .filter((planet) => planet.ownerPlayerId !== null)
          const homeStar = galaxy.systems.find(({ planets }) => planets.some(({ id }) => id === ownedPlanets[0]?.id))?.star
          const exploredSystems = galaxy.systems.filter(({ star }) => star.state === ObservationState.EXPLORED)
          return { ...view, ownedPlanets, homeStar, exploredSystems }
        }),
      )

      // Assert
      const visible = { state: ObservationState.VISIBLE, observedTurn: 1 }
      const explored = { state: ObservationState.EXPLORED, observedTurn: 1 }
      const sol = {
        star: { ...explored, name: "Sol", preset: StarPreset.SOL },
        planets: Array.from({ length: 8 }, () => ({ ...explored, ownerPlayerId: null })),
      }
      const expectedViews = players.map(({ account }, index) => {
        const home = views[index]?.ownedPlanets[0]
        Assert.isDefined(home)
        return {
          turn: 1,
          player: { id: account.id },
          homeStar: visible,
          ownedPlanets: [{ ...visible, ownerPlayerId: account.id, preset: PlanetPreset.HOME }],
          exploredSystems: [sol],
          buildings: [
            { planetId: home.id, area: 1, type: BuildingType.COMMAND_CENTER },
            { planetId: home.id, area: 2, type: BuildingType.TRADE_CENTER },
          ],
          ships: [{ ownerPlayerId: account.id, type: ShipType.TRANSPORT, x: home.x, y: home.y }],
        }
      })
      expect(views).toMatchObject(expectedViews)
      expect(new Set(views.map(({ ownedPlanets }) => ownedPlanets[0]?.id)).size).toBe(3)
    })

    it("should reject starting a game as a non-creator", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiner = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })
      await joiner.client.games.join.mutate({ gameId: createdGameId })

      // Act
      const startGame = joiner.client.games.startGame.mutate({ gameId: createdGameId })

      // Assert
      await expect(startGame).rejects.toMatchErrorResponse(StartGameErrorResponses[StartGameError.NOT_GAME_CREATOR])
    })

    it("should reject starting a game that has already started", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })
      await creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const startGame = creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Assert
      await expect(startGame).rejects.toMatchErrorResponse(StartGameErrorResponses[StartGameError.INVALID_GAME_STATUS])
    })

    it("should reject anonymous game start", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const startGame = anonymous.client.games.startGame.mutate({ gameId: 1 })

      // Assert
      await expect(startGame).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })
  })

  describe("create", () => {
    it.each([0, UInt32.max])("should accept the UInt32 seed %i", async (mapGenerationSeed) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      // Act
      const createGameResult = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ mapGenerationSeed }),
      })

      // Assert
      expect(createGameResult).toStrictEqual<typeof createGameResult>({ createdGameId: expect.any(Number) })
    })

    it.each([-1, UInt32.max + 1, 1.5])("should reject the invalid seed %i", async (mapGenerationSeed) => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      // Act
      const createGame = creator.client.games.create.mutate({ configuration: createGameConfigurationStub({ mapGenerationSeed }) })

      // Assert
      await expect(createGame).rejects.toMatchErrorResponse(CreateGameErrorResponses[CreateGameError.INVALID_MAP_SEED])
    })

    it("should create a game for the authenticated player", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      const newGameSettings = createGameConfigurationStub()

      // Act
      const createGameResult = await creator.client.games.create.mutate({ configuration: newGameSettings })

      // Assert
      expect(createGameResult).toStrictEqual<typeof createGameResult>({ createdGameId: expect.any(Number) })

      const createdGame = await creator.client.games.getDetails.query({ gameId: createGameResult.createdGameId })
      const expectedCreator: GameDetailsPlayer = {
        id: branded(creator.account.id),
        alias: creator.account.alias,
        color: PlayerColor.TURQUOISE,
      }

      expect(createdGame).toStrictEqual<typeof createdGame>({
        id: createGameResult.createdGameId,
        createdAt: expect.any(String),
        configuration: {
          name: newGameSettings.name,
          nbSeats: newGameSettings.nbSeats,
          turnIntervalSeconds: newGameSettings.turnIntervalSeconds,
        },
        endedAt: null,
        startedAt: null,
        creator: expectedCreator,
        players: [expectedCreator],
        status: GameStatus.WAITING_FOR_PLAYERS,
        canJoin: false,
        canLeave: false,
        canStart: true,
        canOpen: false,
      })
    })

    it("should create a one-seat game ready to start", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      // Act
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 1 }),
      })

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.status).toBe(GameStatus.READY_TO_START)
    })

    it("should create a game with MAX_NB_SEATS seats", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      // Act
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: MAX_NB_SEATS }),
      })

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.configuration.nbSeats).toBe(MAX_NB_SEATS)
    })

    it("should reject a game with MAX_NB_SEATS + 1 seats", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })

      // Act
      const createGame = creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: MAX_NB_SEATS + 1 }),
      })

      // Assert
      await expect(createGame).rejects.toMatchErrorResponse(CreateGameErrorResponses[CreateGameError.TOO_MANY_SEATS])
    })

    it("should reject anonymous game creation", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const createGame = anonymous.client.games.create.mutate({
        configuration: createGameConfigurationStub(),
      })

      // Assert
      await expect(createGame).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })
  })

  describe("getById", () => {
    it("should get a lobby by id when authenticated", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const viewer = await apiServer.createClient({ authenticated: true })

      const newGameSettings = createGameConfigurationStub()
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: newGameSettings })

      // Act
      const lobby = await viewer.client.games.getDetails.query({ gameId: createdGameId })

      // Assert
      const expectedCreator: GameDetailsPlayer = {
        id: branded(creator.account.id),
        alias: creator.account.alias,
        color: PlayerColor.TURQUOISE,
      }
      expect(lobby).toStrictEqual<typeof lobby>({
        id: createdGameId,
        createdAt: expect.any(String),
        endedAt: null,
        configuration: {
          name: newGameSettings.name,
          nbSeats: newGameSettings.nbSeats,
          turnIntervalSeconds: newGameSettings.turnIntervalSeconds,
        },
        startedAt: null,
        creator: expectedCreator,
        players: [expectedCreator],
        status: GameStatus.WAITING_FOR_PLAYERS,
        canJoin: true,
        canLeave: false,
        canStart: false,
        canOpen: false,
      })
    })

    it("should get a lobby by id anonymously", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const anonymous = await apiServer.createClient({ authenticated: false })

      const newGameSettings = createGameConfigurationStub()
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: newGameSettings })

      // Act
      const lobby = await anonymous.client.games.getDetails.query({ gameId: createdGameId })

      // Assert
      const expectedCreator: GameDetailsPlayer = {
        id: branded(creator.account.id),
        alias: creator.account.alias,
        color: PlayerColor.TURQUOISE,
      }
      expect(lobby).toStrictEqual<typeof lobby>({
        id: createdGameId,
        createdAt: expect.any(String),
        endedAt: null,
        configuration: {
          name: newGameSettings.name,
          nbSeats: newGameSettings.nbSeats,
          turnIntervalSeconds: newGameSettings.turnIntervalSeconds,
        },
        startedAt: null,
        creator: expectedCreator,
        players: [expectedCreator],
        status: GameStatus.WAITING_FOR_PLAYERS,
        canJoin: false,
        canLeave: false,
        canStart: false,
        canOpen: false,
      })
    })

    it("should only allow joined players to open a started game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const viewer = await apiServer.createClient({ authenticated: true })
      const anonymous = await apiServer.createClient({ authenticated: false })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })
      await creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const playerLobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      const nonPlayerLobby = await viewer.client.games.getDetails.query({ gameId: createdGameId })
      const anonymousLobby = await anonymous.client.games.getDetails.query({ gameId: createdGameId })

      // Assert
      expect({
        player: { status: playerLobby.status, canOpen: playerLobby.canOpen },
        nonPlayer: { status: nonPlayerLobby.status, canOpen: nonPlayerLobby.canOpen },
        anonymous: { status: anonymousLobby.status, canOpen: anonymousLobby.canOpen },
      }).toStrictEqual({
        player: { status: GameStatus.IN_PROGRESS, canOpen: true },
        nonPlayer: { status: GameStatus.IN_PROGRESS, canOpen: false },
        anonymous: { status: GameStatus.IN_PROGRESS, canOpen: false },
      })
    })

    it("should return not found when getting a missing lobby by id", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const getLobby = anonymous.client.games.getDetails.query({ gameId: 404 })

      // Assert
      await expect(getLobby).rejects.toMatchErrorResponse(GetGameByIdErrorResponses[GetGameByIdError.GAME_NOT_FOUND])
    })
  })

  describe("join", () => {
    it("should allocate high-contrast colors first in a small lobby", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const firstJoiner = await apiServer.createClient({ authenticated: true })
      const secondJoiner = await apiServer.createClient({ authenticated: true })
      const thirdJoiner = await apiServer.createClient({ authenticated: true })
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 4 }),
      })

      // Act
      await firstJoiner.client.games.join.mutate({ gameId: createdGameId })
      await secondJoiner.client.games.join.mutate({ gameId: createdGameId })
      await thirdJoiner.client.games.join.mutate({ gameId: createdGameId })

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      const colorsByPlayerId = new Map(lobby.players.map(({ id, color }) => [id, color]))
      expect(colorsByPlayerId.get(branded<PlayerId>(creator.account.id))).toBe(PlayerColor.TURQUOISE)
      expect(colorsByPlayerId.get(branded<PlayerId>(firstJoiner.account.id))).toBe(PlayerColor.PINK)
      expect(colorsByPlayerId.get(branded<PlayerId>(secondJoiner.account.id))).toBe(PlayerColor.YELLOW)
      expect(colorsByPlayerId.get(branded<PlayerId>(thirdJoiner.account.id))).toBe(PlayerColor.ORANGE)
    })

    it("should assign every player color in a maximum sized lobby", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiners = await Promise.all(
        Array.from({ length: MAX_NB_SEATS - 1 }, async () => await apiServer.createClient({ authenticated: true })),
      )
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: MAX_NB_SEATS }),
      })

      // Act
      await Promise.all(joiners.map(async (joiner) => await joiner.client.games.join.mutate({ gameId: createdGameId })))

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(new Set(lobby.players.map(({ color }) => color))).toStrictEqual(new Set(Object.values(PlayerColor)))
    })

    it("should assign every player color in a maximum sized lobby as players leave and rejoin", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiners = await Promise.all(
        Array.from({ length: MAX_NB_SEATS - 1 }, async () => await apiServer.createClient({ authenticated: true })),
      )
      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: MAX_NB_SEATS }),
      })

      await Promise.all(joiners.map(async (joiner) => await joiner.client.games.join.mutate({ gameId: createdGameId })))

      // Act
      const leavers = joiners.slice(joiners.length / 2)

      await Promise.all(leavers.map(async (leaver) => await leaver.client.games.leave.mutate({ gameId: createdGameId })))

      await Promise.all(leavers.map(async (rejoiner) => await rejoiner.client.games.join.mutate({ gameId: createdGameId })))

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(new Set(lobby.players.map(({ color }) => color))).toStrictEqual(new Set(Object.values(PlayerColor)))
    })

    it("should join a game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiner = await apiServer.createClient({ authenticated: true })

      const newGameSettings = createGameConfigurationStub({ nbSeats: 2 })
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: newGameSettings })

      // Act
      await joiner.client.games.join.mutate({ gameId: createdGameId })

      // Assert
      const joinedLobby = await joiner.client.games.getDetails.query({ gameId: createdGameId })
      const expectedCreator: GameDetailsPlayer = {
        id: branded(creator.account.id),
        alias: creator.account.alias,
        color: PlayerColor.TURQUOISE,
      }
      const expectedJoiner: GameDetailsPlayer = {
        id: branded(joiner.account.id),
        alias: joiner.account.alias,
        color: PlayerColor.PINK,
      }

      expect(joinedLobby).toStrictEqual<typeof joinedLobby>({
        id: createdGameId,
        createdAt: expect.any(String),
        endedAt: null,
        configuration: {
          name: newGameSettings.name,
          nbSeats: newGameSettings.nbSeats,
          turnIntervalSeconds: newGameSettings.turnIntervalSeconds,
        },
        startedAt: null,
        creator: expectedCreator,
        players: [expectedCreator, expectedJoiner],
        status: GameStatus.READY_TO_START,
        canJoin: false,
        canLeave: true,
        canStart: false,
        canOpen: false,
      })
    })

    it("should reject joining a game that is full", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      const { api, accountsRepository } = await createApiStub({ db })
      using apiServer = new ApiServer({ api, accountsRepository })
      const creator = await apiServer.createClient({ authenticated: true })
      const player = await apiServer.createClient({ authenticated: true })
      const joiner = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 2 }),
      })

      await player.client.games.join.mutate({ gameId: createdGameId })

      // Act
      const joinGame = joiner.client.games.join.mutate({ gameId: createdGameId })

      // Assert
      await expect(joinGame).rejects.toMatchErrorResponse(JoinGameErrorResponses[JoinGameError.LOBBY_FULL])

      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.players).toHaveLength(2)
    })

    it("should reject joining a game that has started", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiner = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })
      await creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const joinGame = joiner.client.games.join.mutate({ gameId: createdGameId })

      // Assert
      await expect(joinGame).rejects.toMatchErrorResponse(JoinGameErrorResponses[JoinGameError.GAME_ALREADY_STARTED])

      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.players).toHaveLength(1)
    })

    it("should successfully join a game the player is already in without joining twice", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const joiner = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({
        configuration: createGameConfigurationStub({ nbSeats: 3 }),
      })
      await joiner.client.games.join.mutate({ gameId: createdGameId })

      // Act
      await joiner.client.games.join.mutate({ gameId: createdGameId })

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.players).toHaveLength(2)
      expect(lobby.status).toBe(GameStatus.WAITING_FOR_PLAYERS)
    })

    it("should reject anonymous game join", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const joinGame = anonymous.client.games.join.mutate({ gameId: 1 })

      // Assert
      await expect(joinGame).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })
  })

  describe("leave", () => {
    it("should leave a game", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const leaver = await apiServer.createClient({ authenticated: true })

      const newGameSettings = createGameConfigurationStub({ nbSeats: 2 })
      const { createdGameId } = await creator.client.games.create.mutate({ configuration: newGameSettings })

      await leaver.client.games.join.mutate({ gameId: createdGameId })

      // Act
      await leaver.client.games.leave.mutate({ gameId: createdGameId })

      // Assert
      const leftLobby = await leaver.client.games.getDetails.query({ gameId: createdGameId })
      const expectedCreator: GameDetailsPlayer = {
        id: branded(creator.account.id),
        alias: creator.account.alias,
        color: PlayerColor.TURQUOISE,
      }

      expect(leftLobby).toStrictEqual<typeof leftLobby>({
        id: createdGameId,
        createdAt: expect.any(String),
        endedAt: null,
        configuration: {
          name: newGameSettings.name,
          nbSeats: newGameSettings.nbSeats,
          turnIntervalSeconds: newGameSettings.turnIntervalSeconds,
        },
        startedAt: null,
        creator: expectedCreator,
        players: [expectedCreator],
        status: GameStatus.WAITING_FOR_PLAYERS,
        canJoin: true,
        canLeave: false,
        canStart: false,
        canOpen: false,
      })
    })

    it("should reject leaving a game that has started", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const leaver = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })
      await leaver.client.games.join.mutate({ gameId: createdGameId })
      await creator.client.games.startGame.mutate({ gameId: createdGameId })

      // Act
      const leaveGame = leaver.client.games.leave.mutate({ gameId: createdGameId })

      // Assert
      await expect(leaveGame).rejects.toMatchErrorResponse(LeaveGameErrorResponses[LeaveGameError.GAME_ALREADY_STARTED])
    })

    it("should reject leaving a game as its creator", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const player = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await player.client.games.create.mutate({ configuration: createGameConfigurationStub() })

      // Act
      const leaveGame = player.client.games.leave.mutate({ gameId: createdGameId })

      // Assert
      await expect(leaveGame).rejects.toMatchErrorResponse(LeaveGameErrorResponses[LeaveGameError.CREATOR_CANNOT_LEAVE])
    })

    it("should successfully leave a game the player has not joined", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const creator = await apiServer.createClient({ authenticated: true })
      const nonPlayer = await apiServer.createClient({ authenticated: true })

      const { createdGameId } = await creator.client.games.create.mutate({ configuration: createGameConfigurationStub() })

      // Act
      await nonPlayer.client.games.leave.mutate({ gameId: createdGameId })

      // Assert
      const lobby = await creator.client.games.getDetails.query({ gameId: createdGameId })
      expect(lobby.players).toHaveLength(1)
    })

    it("should reject anonymous game leave", async () => {
      // Arrange
      await using db = await createIntegrationTestDb()
      using apiServer = new ApiServer(await createApiStub({ db }))
      const anonymous = await apiServer.createClient({ authenticated: false })

      // Act
      const leaveGame = anonymous.client.games.leave.mutate({ gameId: 1 })

      // Assert
      await expect(leaveGame).rejects.toMatchObject({ data: { code: "UNAUTHORIZED" } })
    })
  })
})
