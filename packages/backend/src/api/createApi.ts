import { type Logger, Rethrow } from "@guillaume-docquier/tools-ts"
import type { TRPCError } from "@trpc/server"
import { createExpressMiddleware } from "@trpc/server/adapters/express"
import compression from "compression"
import express, { type Express } from "express"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { z } from "zod"
import type { AccountsRepository } from "#api/accounts/accounts.repository.ts"
import { createAccountsRouter } from "#api/accounts/accounts.router.ts"
import { FinishOnboardingUseCase } from "#api/accounts/finishOnboarding.useCase.ts"
import type { AuthService } from "#api/auth/auth.service.ts"
import type { CancelOrderRepository } from "#api/gameplay/cancelOrder/cancelOrder.repository.ts"
import { CancelOrderUseCase } from "#api/gameplay/cancelOrder/cancelOrder.useCase.ts"
import type { GameplayRepository } from "#api/gameplay/gameplay.repository.ts"
import { createGameplayRouter } from "#api/gameplay/gameplay.router.ts"
import type { GetWorldViewRepository } from "#api/gameplay/getWorldView/getWorldView.repository.ts"
import { GetWorldViewUseCase } from "#api/gameplay/getWorldView/getWorldView.useCase.ts"
import { GetOrdersUseCase } from "#api/gameplay/orders/getOrders.useCase.ts"
import type { SubmitOrderRepository } from "#api/gameplay/submitOrder/submitOrder.repository.ts"
import { SubmitOrderUseCase } from "#api/gameplay/submitOrder/submitOrder.useCase.ts"
import { GetTurnStateUseCase } from "#api/gameplay/turnState/getTurnState.useCase.ts"
import { UpdateReadinessUseCase } from "#api/gameplay/updateReadiness/updateReadiness.useCase.ts"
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

const TurnStateChangedSchema = z.coerce.number().pipe(GameIdSchema)
const OrdersChangedSchema = z.object({
  gameId: GameIdSchema,
  playerId: PlayerIdSchema.optional(),
})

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
  cancelOrderRepository: CancelOrderRepository
  gameplayRepository: GameplayRepository
  getWorldViewRepository: GetWorldViewRepository
  submitOrderRepository: SubmitOrderRepository
}): Promise<Express> {
  const applicationServices = { ...services, createTransaction }
  const useCases = {
    cancelOrderUseCase: new CancelOrderUseCase(applicationServices),
    getOrdersUseCase: new GetOrdersUseCase(applicationServices),
    submitOrderUseCase: new SubmitOrderUseCase(applicationServices),
    finishOnboardingUseCase: new FinishOnboardingUseCase(applicationServices),
    getGameListingsUseCase: new GetGameListingsUseCase(applicationServices),
    createGameUseCase: new CreateGameUseCase(applicationServices),
    getGameDetailsUseCase: new GetGameDetailsUseCase(applicationServices),
    joinGameUseCase: new JoinGameUseCase(applicationServices),
    leaveGameUseCase: new LeaveGameUseCase(applicationServices),
    getWorldViewUseCase: new GetWorldViewUseCase(applicationServices),
    getTurnStateUseCase: new GetTurnStateUseCase(applicationServices),
    startGameUseCase: new StartGameUseCase(applicationServices),
    updateReadinessUseCase: new UpdateReadinessUseCase(applicationServices),
  }

  notificationListener.listen("turn_state_changed", {
    onPayload: (payload) => {
      void useCases.getTurnStateUseCase.refresh(TurnStateChangedSchema.parse(payload))
    },
    onReady: () => {
      useCases.getTurnStateUseCase.listenerReady()
    },
  })

  notificationListener.listen("orders_changed", {
    onPayload: (payload) => {
      void useCases.getOrdersUseCase.refresh(OrdersChangedSchema.parse(JSON.parse(payload)))
    },
    onReady: () => {
      useCases.getOrdersUseCase.listenerReady()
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
  cancelOrderUseCase: CancelOrderUseCase
  getOrdersUseCase: GetOrdersUseCase
  submitOrderUseCase: SubmitOrderUseCase
  finishOnboardingUseCase: FinishOnboardingUseCase
  getGameListingsUseCase: GetGameListingsUseCase
  createGameUseCase: CreateGameUseCase
  getGameDetailsUseCase: GetGameDetailsUseCase
  joinGameUseCase: JoinGameUseCase
  leaveGameUseCase: LeaveGameUseCase
  gamesRepository: GamesRepository
  getWorldViewUseCase: GetWorldViewUseCase
  getTurnStateUseCase: GetTurnStateUseCase
  startGameUseCase: StartGameUseCase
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
