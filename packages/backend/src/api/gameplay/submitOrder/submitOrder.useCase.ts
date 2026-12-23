import { type Logger, NotImplementedError, Result } from "@guillaume-docquier/tools-ts"
import type { DraftOrder } from "shared/domain/orders/DraftOrder.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { finalizeBuildShipOrder } from "shared/game-rules/orders/finalizers/finalizeBuildShipOrder.ts"
import { finalizeBuildStructureOrder } from "shared/game-rules/orders/finalizers/finalizeBuildStructureOrder.ts"
import { finalizeClaimPlanetOrder } from "shared/game-rules/orders/finalizers/finalizeClaimPlanetOrder.ts"
import { finalizeMoveShipOrder } from "shared/game-rules/orders/finalizers/finalizeMoveShipOrder.ts"
import type { CreateTransaction, Transaction } from "#lib/db/createDb.ts"
import type { SubmitOrderRepository } from "../submitOrder.repository.ts"
import type { SubmitOrderCommand } from "./submitOrder.command.ts"
import { SubmitOrderError, SubmitOrderRollbackError } from "./submitOrder.error.ts"

export class SubmitOrderUseCase {
  private readonly logger: Logger
  private readonly submitOrderRepository: SubmitOrderRepository
  private readonly createTransaction: CreateTransaction

  public constructor({
    logger,
    submitOrderRepository,
    createTransaction,
  }: {
    logger: Logger
    submitOrderRepository: SubmitOrderRepository
    createTransaction: CreateTransaction
  }) {
    this.logger = logger.child({ scope: "submit-order" })
    this.submitOrderRepository = submitOrderRepository
    this.createTransaction = createTransaction
  }

  public async execute(
    { gameId, turn, ...orderDetails }: SubmitOrderCommand,
    { playerId }: { playerId: PlayerId },
  ): Promise<Result<void, string>> {
    const result = await this.createTransaction(async (tx) => {
      const context = await this.submitOrderRepository.getOrdersForUpdate({ gameId, turn, playerId }, tx)
      if (Result.isFailure(context)) {
        throw new SubmitOrderRollbackError(context.error)
      }

      const finalizationResult = await this.finalizeOrder({ ...context.value, ...orderDetails }, tx)
      if (Result.isFailure(finalizationResult)) {
        throw new SubmitOrderRollbackError(finalizationResult.error)
      }

      await this.submitOrderRepository.insertOrder(finalizationResult.value, tx)
    })

    if (Result.isFailure(result)) {
      if (result.error instanceof SubmitOrderRollbackError) {
        return Result.Failure(result.error.code)
      }

      this.logger.error("Could not submit order", { error: result.error })
      return Result.Failure(SubmitOrderError.UNKNOWN)
    }

    return result
  }

  // CONSTRAINT: codescene flags this with high cyclomatic complexity, but the method is simple. @codescene(disable:"Complex Method")
  private async finalizeOrder(order: DraftOrder, tx: Transaction): Promise<Result<Order, SubmitOrderError>> {
    switch (order.type) {
      case OrderType.BUILD_SHIP:
        return finalizeBuildShipOrder(order, await this.submitOrderRepository.getBuildShipOrderFinalizationContext(order, tx))
      case OrderType.BUILD_STRUCTURE:
        return finalizeBuildStructureOrder(order, await this.submitOrderRepository.getBuildStructureOrderFinalizationContext(order, tx))
      case OrderType.MOVE_SHIP:
        return finalizeMoveShipOrder(order, await this.submitOrderRepository.getMoveShipOrderFinalizationContext(order, tx))
      case OrderType.CLAIM_PLANET:
        return finalizeClaimPlanetOrder(order, await this.submitOrderRepository.getClaimPlanetOrderFinalizationContext(order, tx))
      case OrderType.LOAD_CARGO:
      case OrderType.UNLOAD_CARGO:
      case OrderType.DONATE_RESOURCE:
      case OrderType.REFINE_RESOURCES:
        throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
    }
  }
}
