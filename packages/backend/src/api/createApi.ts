import { type Logger, Rethrow } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import type { TRPCError } from "@trpc/server"
import { createExpressMiddleware } from "@trpc/server/adapters/express"
import compression from "compression"
import express, { type Express } from "express"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import type { AccountsRepository } from "#api/accounts/accounts.repository.ts"
import { createAccountsRouter } from "#api/accounts/accounts.router.ts"
import { FinishOnboardingUseCase } from "#api/accounts/finishOnboarding.useCase.ts"
import type { AuthService } from "#api/auth/auth.service.ts"
import { ClaimPlanetUseCase } from "#api/gameplay/claimPlanet.useCase.ts"
import { ConstructionUseCase } from "#api/gameplay/construction.useCase.ts"
import type { GameplayRepository } from "#api/gameplay/gameplay.repository.ts"
import { createGameplayRouter } from "#api/gameplay/gameplay.router.ts"
import { GetPlayerViewUseCase } from "#api/gameplay/getPlayerView.useCase.ts"
import { GetTurnStateUseCase } from "#api/gameplay/getTurnState.useCase.ts"
import { LoadItemsUseCase } from "#api/gameplay/loadItems.useCase.ts"
import { MoveShipUseCase } from "#api/gameplay/moveShip.useCase.ts"
import { RefineItemsUseCase } from "#api/gameplay/refineItems.useCase.ts"
import { ReleaseItemsUseCase } from "#api/gameplay/releaseItems.useCase.ts"
import { SetMineOutputUseCase } from "#api/gameplay/setMineOutput.useCase.ts"
import { ShipbuildUseCase } from "#api/gameplay/shipbuild.useCase.ts"
import { UnloadItemsUseCase } from "#api/gameplay/unloadItems.useCase.ts"
import { UpdateReadinessUseCase } from "#api/gameplay/updateReadiness.useCase.ts"
import { CreateGameUseCase } from "#api/games/createGame.useCase.ts"
import type { GamesRepository } from "#api/games/games.repository.ts"
import { createGamesRouter } from "#api/games/games.router.ts"
import { GetGameDetailsUseCase } from "#api/games/getGameDetails.useCase.ts"
import { GetGameListingsUseCase } from "#api/games/getGameListings.useCase.ts"
import { JoinGameUseCase } from "#api/games/joinGame.useCase.ts"
import { LeaveGameUseCase } from "#api/games/leaveGame.useCase.ts"
import { StartGameUseCase } from "#api/games/startGame.useCase.ts"
import { createHealthRouter } from "#api/health/health.router.ts"
import type { Clock } from "#lib/Clock.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { NotificationListener } from "#lib/db/PostgresNotificationListener.ts"
import { createTrpc, createTrpcContext } from "./trpc.ts"

export async function createApi({
  createTransaction,
  authService,
  notificationListener,
  ...services
}: {
  createTransaction: CreateTransaction
  notificationListener: NotificationListener
  authService: AuthService
  logger: Logger
  clock: Clock
  accountsRepository: AccountsRepository
  gamesRepository: GamesRepository
  gameplayRepository: GameplayRepository
}): Promise<Express> {
  const applicationServices = { ...services, createTransaction }
  const useCases = {
    finishOnboardingUseCase: new FinishOnboardingUseCase(applicationServices),
    getGameListingsUseCase: new GetGameListingsUseCase(applicationServices),
    createGameUseCase: new CreateGameUseCase(applicationServices),
    getGameDetailsUseCase: new GetGameDetailsUseCase(applicationServices),
    joinGameUseCase: new JoinGameUseCase(applicationServices),
    leaveGameUseCase: new LeaveGameUseCase(applicationServices),
    getPlayerViewUseCase: new GetPlayerViewUseCase(applicationServices),
    getTurnStateUseCase: new GetTurnStateUseCase(applicationServices),
    startGameUseCase: new StartGameUseCase(applicationServices),
    setMineOutputUseCase: new SetMineOutputUseCase(applicationServices),
    claimPlanetUseCase: new ClaimPlanetUseCase(applicationServices),
    refineItemsUseCase: new RefineItemsUseCase(applicationServices),
    releaseItemsUseCase: new ReleaseItemsUseCase(applicationServices),
    loadItemsUseCase: new LoadItemsUseCase(applicationServices),
    unloadItemsUseCase: new UnloadItemsUseCase(applicationServices),
    moveShipUseCase: new MoveShipUseCase(applicationServices),
    shipbuildUseCase: new ShipbuildUseCase(applicationServices),
    constructionUseCase: new ConstructionUseCase(applicationServices),
    updateReadinessUseCase: new UpdateReadinessUseCase(applicationServices),
  }

  notificationListener.listen("turn_state_changed", {
    onPayload: (payload) => {
      const gameId = typedParse(GameIdSchema, Number(payload))
      void useCases.getTurnStateUseCase.refresh(gameId)
    },
    onReady: () => {
      useCases.getTurnStateUseCase.listenerReady()
    },
  })

  const app = express()
  app.use(compression())
  app.use(...authService.authenticationMiddlewares())

  app.use(
    "/trpc",
    createExpressMiddleware({
      router: createTrpcRouter({ ...useCases, ...services }),
      createContext: createTrpcContext,
      onError: createErrorHandler({ logger: services.logger }),
    }),
  )

  app.use(createHealthRouter())

  return app
}

export type TrpcRouter = ReturnType<typeof createTrpcRouter>
// oxlint-disable-next-line typescript/explicit-function-return-type -- Let trpc inference do the work
function createTrpcRouter({
  logger,
  gamesRepository,
  ...services
}: {
  finishOnboardingUseCase: FinishOnboardingUseCase
  getGameListingsUseCase: GetGameListingsUseCase
  createGameUseCase: CreateGameUseCase
  getGameDetailsUseCase: GetGameDetailsUseCase
  joinGameUseCase: JoinGameUseCase
  leaveGameUseCase: LeaveGameUseCase
  gamesRepository: GamesRepository
  getPlayerViewUseCase: GetPlayerViewUseCase
  getTurnStateUseCase: GetTurnStateUseCase
  startGameUseCase: StartGameUseCase
  setMineOutputUseCase: SetMineOutputUseCase
  claimPlanetUseCase: ClaimPlanetUseCase
  refineItemsUseCase: RefineItemsUseCase
  releaseItemsUseCase: ReleaseItemsUseCase
  loadItemsUseCase: LoadItemsUseCase
  unloadItemsUseCase: UnloadItemsUseCase
  moveShipUseCase: MoveShipUseCase
  shipbuildUseCase: ShipbuildUseCase
  constructionUseCase: ConstructionUseCase
  updateReadinessUseCase: UpdateReadinessUseCase
  logger: Logger
}) {
  const trpc = createTrpc({ logger, gamesRepository })
  const routerServices = { trpc, logger, ...services }

  return trpc.router({
    accounts: createAccountsRouter(routerServices),
    gameplay: createGameplayRouter(routerServices),
    games: createGamesRouter(routerServices),
  })
}

// CONSTRAINT: trpc catches all errors and doesn't log them. We want to log unexpected errors, which trpc returns as "INTERNAL_SERVER_ERROR".
function createErrorHandler({ logger }: { logger: Logger }) {
  return ({ error }: { error: TRPCError }): void => {
    if (error.code !== "INTERNAL_SERVER_ERROR") {
      return
    }

    if (error.cause === undefined) {
      return
    }

    Rethrow.ifFatal(error.cause)

    logger.error("Uncaught error", { error: error.cause })
  }
}
