import { PlayerViewSchema } from "#api/gameplay/PlayerView.ts"
import { TurnStateSchema } from "#api/gameplay/TurnState.ts"
import { UpdateReadinessErrorResponses } from "#api/gameplay/updateReadiness.error.ts"
import { streamedOutput } from "#api/subscriptions/streamedOutput.ts"
import { NO_OUTPUT, type Trpc, toTrpcOutput } from "#api/trpc.ts"
import { CancelOrderCommandSchema } from "./cancelOrder.command.ts"
import { CancelOrderErrorResponses } from "./cancelOrder.error.ts"
import type { CancelOrderUseCase } from "./cancelOrder.useCase.ts"
import { GetOrdersErrorResponses } from "./getOrders.error.ts"
import { GetOrdersQuerySchema } from "./getOrders.query.ts"
import type { GetOrdersUseCase } from "./getOrders.useCase.ts"
import { GetPlayerViewErrorResponses } from "./getPlayerView.error.ts"
import { GetPlayerViewQuerySchema } from "./getPlayerView.query.ts"
import type { GetPlayerViewUseCase } from "./getPlayerView.useCase.ts"
import { GetTurnStateErrorResponses } from "./getTurnState.error.ts"
import { GetTurnStateQuerySchema } from "./getTurnState.query.ts"
import type { GetTurnStateUseCase } from "./getTurnState.useCase.ts"
import { OrdersForTurnSchema } from "./OrdersForTurn.ts"
import { SubmitOrderCommandSchema } from "./submitOrder.command.ts"
import { SubmitOrderErrorResponses } from "./submitOrder.error.ts"
import type { SubmitOrderUseCase } from "./submitOrder.useCase.ts"
import { UpdateReadinessCommandSchema } from "./updateReadiness.command.ts"
import type { UpdateReadinessUseCase } from "./updateReadiness.useCase.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let trpc inference do the work
export function createGameplayRouter({
  trpc,
  cancelOrderUseCase,
  getOrdersUseCase,
  submitOrderUseCase,
  getPlayerViewUseCase,
  getTurnStateUseCase,
  updateReadinessUseCase,
}: {
  trpc: Trpc
  cancelOrderUseCase: CancelOrderUseCase
  getOrdersUseCase: GetOrdersUseCase
  submitOrderUseCase: SubmitOrderUseCase
  getPlayerViewUseCase: GetPlayerViewUseCase
  getTurnStateUseCase: GetTurnStateUseCase
  updateReadinessUseCase: UpdateReadinessUseCase
}) {
  return trpc.router({
    submitOrder: trpc.inGameProcedure
      .input(SubmitOrderCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(submitOrderUseCase.execute(input, { playerId }), SubmitOrderErrorResponses),
      ),

    cancelOrder: trpc.inGameProcedure
      .input(CancelOrderCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(cancelOrderUseCase.execute(input, { playerId }), CancelOrderErrorResponses),
      ),

    orders: trpc.inGameProcedure
      .input(GetOrdersQuerySchema)
      .output(streamedOutput(OrdersForTurnSchema))
      .subscription(async function* ({ input, ctx: { playerId }, signal }) {
        for await (const snapshot of getOrdersUseCase.execute(input, { playerId }, signal)) {
          yield await toTrpcOutput(snapshot, GetOrdersErrorResponses)
        }
      }),

    updateReadiness: trpc.inGameProcedure
      .input(UpdateReadinessCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(updateReadinessUseCase.execute(input, { playerId }), UpdateReadinessErrorResponses),
      ),

    turnState: trpc.inGameProcedure
      .input(GetTurnStateQuerySchema)
      .output(streamedOutput(TurnStateSchema))
      .subscription(async function* ({ input, signal }) {
        for await (const snapshot of getTurnStateUseCase.execute(input, signal)) {
          yield await toTrpcOutput(snapshot, GetTurnStateErrorResponses)
        }
      }),

    getPlayerView: trpc.inGameProcedure
      .input(GetPlayerViewQuerySchema)
      .output(PlayerViewSchema)
      .query(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(getPlayerViewUseCase.execute(input, { playerId }), GetPlayerViewErrorResponses),
      ),
  })
}
