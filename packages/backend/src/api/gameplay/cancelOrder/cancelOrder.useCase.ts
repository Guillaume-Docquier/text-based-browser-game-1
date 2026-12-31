import { type Logger, NotImplementedError, Result } from "@guillaume-docquier/tools-ts"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { validateBuildShipOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateBuildShipOrderCancellation.ts"
import { validateBuildStructureOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateBuildStructureOrderCancellation.ts"
import { validateClaimPlanetOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateClaimPlanetOrderCancellation.ts"
import { validateMoveShipOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateMoveShipOrderCancellation.ts"
import { validateTransferCargoOrderCancellation } from "shared/game-rules/orders/cancellation-validators/validateTransferCargoOrderCancellation.ts"
import type { CreateTransaction, Transaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "../gameplay.repository.ts"
import type { SubmitOrderRepository } from "../submitOrder.repository.ts"
import type { CancelOrderCommand } from "./cancelOrder.command.ts"
import { CancelOrderError, CancelOrderRollbackError } from "./cancelOrder.error.ts"

export class CancelOrderUseCase {
  private readonly logger: Logger
  private readonly gameplayRepository: GameplayRepository
  private readonly submitOrderRepository: SubmitOrderRepository
  private readonly createTransaction: CreateTransaction

  public constructor({
    logger,
    gameplayRepository,
    submitOrderRepository,
    createTransaction,
  }: {
    logger: Logger
    gameplayRepository: GameplayRepository
    submitOrderRepository: SubmitOrderRepository
    createTransaction: CreateTransaction
  }) {
    this.logger = logger.child({ scope: "cancel-order" })
    this.gameplayRepository = gameplayRepository
    this.submitOrderRepository = submitOrderRepository
    this.createTransaction = createTransaction
  }

  public async execute(
    { gameId, turn, orderId }: CancelOrderCommand,
    { playerId }: { playerId: PlayerId },
  ): Promise<Result<void, CancelOrderError>> {
    const result = await this.createTransaction(async (tx) => {
      const context = await this.submitOrderRepository.getOrdersForUpdate({ gameId, turn, playerId }, tx)
      if (Result.isFailure(context)) {
        throw new CancelOrderRollbackError(context.error)
      }

      const committedOrders = await this.submitOrderRepository.getCommittedOrders(context.value, tx)
      const order = committedOrders.find((item) => item.id === orderId)
      if (order === undefined) {
        return
      }

      const validation = await this.validateOrderCancellation(order, committedOrders, tx)
      if (Result.isFailure(validation)) {
        throw new CancelOrderRollbackError(validation.error)
      }

      await this.gameplayRepository.cancelOrder({ context: context.value, orderId }, tx)
    })

    if (Result.isFailure(result)) {
      if (result.error instanceof CancelOrderRollbackError) {
        return Result.Failure(result.error.code)
      }

      this.logger.error("Could not cancel order", { error: result.error })
      return Result.Failure(CancelOrderError.UNKNOWN)
    }

    return result
  }

  // INTENT: Keep cancellation dispatch exhaustive and parallel to submission. @codescene(disable:"Complex Method")
  private async validateOrderCancellation(
    order: Order,
    committedOrders: Order[],
    tx: Transaction,
  ): Promise<Result<void, CancelOrderError>> {
    switch (order.type) {
      case OrderType.BUILD_SHIP:
        return validateBuildShipOrderCancellation()
      case OrderType.BUILD_STRUCTURE:
        return validateBuildStructureOrderCancellation()
      case OrderType.MOVE_SHIP:
        return validateMoveShipOrderCancellation()
      case OrderType.CLAIM_PLANET:
        return validateClaimPlanetOrderCancellation()
      case OrderType.TRANSFER_CARGO:
        return validateTransferCargoOrderCancellation(
          order,
          await this.submitOrderRepository.getTransferCargoOrderCancellationContext(order, committedOrders, tx),
        )
      case OrderType.DONATE_RESOURCE:
      case OrderType.REFINE_RESOURCES:
        throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
    }
  }
}
