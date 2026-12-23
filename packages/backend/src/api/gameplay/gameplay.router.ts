import { streamedOutput } from "#api/subscriptions/streamedOutput.ts"
import { NO_OUTPUT, type Trpc, toTrpcOutput } from "#api/trpc.ts"
import { CancelOrderCommandSchema } from "./cancelOrder/cancelOrder.command.ts"
import { CancelOrderErrorResponses } from "./cancelOrder/cancelOrder.error.ts"
import type { CancelOrderUseCase } from "./cancelOrder/cancelOrder.useCase.ts"
import { GetPlayerViewErrorResponses } from "./getPlayerView/getPlayerView.error.ts"
import { GetPlayerViewQuerySchema } from "./getPlayerView/getPlayerView.query.ts"
import type { GetPlayerViewUseCase } from "./getPlayerView/getPlayerView.useCase.ts"
import { PlayerViewSchema } from "./getPlayerView/PlayerView.ts"
import { GetOrdersErrorResponses } from "./orders/getOrders.error.ts"
import { GetOrdersQuerySchema } from "./orders/getOrders.query.ts"
import type { GetOrdersUseCase } from "./orders/getOrders.useCase.ts"
import { OrdersForTurnSchema } from "./orders/OrdersForTurn.ts"
import { SubmitOrderCommandSchema } from "./submitOrder/submitOrder.command.ts"
import { SubmitOrderErrorResponses } from "./submitOrder/submitOrder.error.ts"
import type { SubmitOrderUseCase } from "./submitOrder/submitOrder.useCase.ts"
import { GetTurnStateErrorResponses } from "./turnState/getTurnState.error.ts"
import { GetTurnStateQuerySchema } from "./turnState/getTurnState.query.ts"
import type { GetTurnStateUseCase } from "./turnState/getTurnState.useCase.ts"
import { TurnStateSchema } from "./turnState/TurnState.ts"
import { UpdateReadinessCommandSchema } from "./updateReadiness/updateReadiness.command.ts"
import { UpdateReadinessErrorResponses } from "./updateReadiness/updateReadiness.error.ts"
import type { UpdateReadinessUseCase } from "./updateReadiness/updateReadiness.useCase.ts"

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
