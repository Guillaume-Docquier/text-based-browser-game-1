import { type Logger, NotImplementedError, Result } from "@guillaume-docquier/tools-ts"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { ValidOrder } from "shared/domain/orders/ValidOrder.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { validateBuildStructureOrder } from "shared/game-rules/orders/validators/validateBuildStructureOrder.ts"
import type { CreateTransaction, Transaction } from "#lib/db/createDb.ts"
import type { SubmitOrderCommand } from "./submitOrder.command.ts"
import { SubmitOrderError, SubmitOrderRollbackError } from "./submitOrder.error.ts"
import type { SubmitOrderRepository } from "./submitOrder.repository.ts"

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

      const order: Order = {
        ...context.value,
        ...orderDetails,
        id: OrderId.create(),
      }

      const validationResult = await this.validateOrder(order, tx)
      if (Result.isFailure(validationResult)) {
        throw new SubmitOrderRollbackError(validationResult.error)
      }

      await this.submitOrderRepository.insertOrder(validationResult.value, tx)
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

  private async validateOrder(order: Order, tx: Transaction): Promise<Result<ValidOrder, SubmitOrderError>> {
    switch (order.type) {
      case OrderType.BUILD_STRUCTURE:
        return validateBuildStructureOrder(order, await this.submitOrderRepository.getBuildStructureOrderValidationContext(order, tx))
      case OrderType.CLAIM_PLANET:
      case OrderType.BUILD_SHIP:
      case OrderType.MOVE_SHIP:
      case OrderType.LOAD_CARGO:
      case OrderType.UNLOAD_CARGO:
      case OrderType.DONATE_RESOURCE:
      case OrderType.REFINE_RESOURCES:
        throw new NotImplementedError({ trackedBy: "https://github.com/Guillaume-Docquier/text-based-browser-game-1/issues/723" })
    }
  }
}
