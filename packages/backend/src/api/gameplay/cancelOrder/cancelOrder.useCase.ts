import { type Logger, Result } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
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
}
