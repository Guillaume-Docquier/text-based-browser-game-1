import { AcceptedOrderSchema, SubmitOrderSchema } from "shared/domain/orders/Order.ts"
import { PlayerViewSchema } from "#api/gameplay/PlayerView.ts"
import { TurnStateStreamSchema } from "#api/gameplay/TurnState.ts"
import { UpdateReadinessErrorResponses } from "#api/gameplay/updateReadiness.error.ts"
import { NO_OUTPUT, type Trpc, toTrpcOutput } from "#api/trpc.ts"
import { GetPlayerViewErrorResponses } from "./getPlayerView.error.ts"
import { GetPlayerViewQuerySchema } from "./getPlayerView.query.ts"
import type { GetPlayerViewUseCase } from "./getPlayerView.useCase.ts"
import type { GetPrivatePlanningStateUseCase } from "./getPrivatePlanningState.useCase.ts"
import { GetTurnStateErrorResponses } from "./getTurnState.error.ts"
import { GetTurnStateQuerySchema } from "./getTurnState.query.ts"
import type { GetTurnStateUseCase } from "./getTurnState.useCase.ts"
import { CancelOrderSchema } from "./planningOrder.command.ts"
import { OrderErrorResponses } from "./planningOrder.error.ts"
import type { PlanningOrdersUseCase } from "./planningOrders.useCase.ts"
import { PlanningTurnSchema, PrivatePlanningStateStreamSchema } from "./PrivatePlanningState.ts"
import { SetMineOutputCommandSchema } from "./setMineOutput.command.ts"
import { SetMineOutputErrorResponses } from "./setMineOutput.error.ts"
import type { SetMineOutputUseCase } from "./setMineOutput.useCase.ts"
import { UpdateReadinessCommandSchema } from "./updateReadiness.command.ts"
import type { UpdateReadinessUseCase } from "./updateReadiness.useCase.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let trpc inference do the work
export function createGameplayRouter({
  trpc,
  planningOrdersUseCase,
  getPrivatePlanningStateUseCase,
  getPlayerViewUseCase,
  getTurnStateUseCase,
  updateReadinessUseCase,
  setMineOutputUseCase,
}: {
  trpc: Trpc
  planningOrdersUseCase: PlanningOrdersUseCase
  getPrivatePlanningStateUseCase: GetPrivatePlanningStateUseCase
  getPlayerViewUseCase: GetPlayerViewUseCase
  getTurnStateUseCase: GetTurnStateUseCase
  setMineOutputUseCase: SetMineOutputUseCase
  updateReadinessUseCase: UpdateReadinessUseCase
}) {
  return trpc.router({
    setMineOutput: trpc.inGameProcedure
      .input(SetMineOutputCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(setMineOutputUseCase.execute(input, { playerId }), SetMineOutputErrorResponses),
      ),
    submitOrder: trpc.inGameProcedure
      .input(SubmitOrderSchema)
      .output(AcceptedOrderSchema)
      .mutation(
        async ({ input, ctx: { playerId } }) => await toTrpcOutput(planningOrdersUseCase.submit(input, { playerId }), OrderErrorResponses),
      ),
    cancelOrder: trpc.inGameProcedure
      .input(CancelOrderSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) => await toTrpcOutput(planningOrdersUseCase.cancel(input, { playerId }), OrderErrorResponses),
      ),
    privatePlanningState: trpc.inGameProcedure
      .input(PlanningTurnSchema)
      .output(PrivatePlanningStateStreamSchema)
      .subscription(async function* ({ input, ctx: { playerId }, signal }) {
        for await (const snapshot of getPrivatePlanningStateUseCase.subscribe({ ...input, playerId }, signal)) {
          yield await toTrpcOutput(snapshot, GetTurnStateErrorResponses)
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
      .output(TurnStateStreamSchema)
      .subscription(async function* ({ input, signal }) {
        for await (const snapshot of getTurnStateUseCase.subscribe(input.gameId, signal)) {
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
