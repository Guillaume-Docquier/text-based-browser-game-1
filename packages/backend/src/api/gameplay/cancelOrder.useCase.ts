import { type Logger, Result } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { CancelOrderCommand } from "./cancelOrder.command.ts"
import { CancelOrderError, CancelOrderRollbackError } from "./cancelOrder.error.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"

export class CancelOrderUseCase {
  private readonly logger: Logger
  private readonly gameplayRepository: GameplayRepository
  private readonly createTransaction: CreateTransaction

  public constructor({
    logger,
    gameplayRepository,
    createTransaction,
  }: {
    logger: Logger
    gameplayRepository: GameplayRepository
    createTransaction: CreateTransaction
  }) {
    this.logger = logger.child({ scope: "cancel-order" })
    this.gameplayRepository = gameplayRepository
    this.createTransaction = createTransaction
  }

  public async execute(command: CancelOrderCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, CancelOrderError>> {
    const { gameId, turn, orderId } = command
    const result = await this.createTransaction(async (tx) => {
      const context = await this.gameplayRepository.getOrdersForUpdate({ gameId, turn, playerId }, tx)
      if (Result.isFailure(context)) {
        throw new CancelOrderRollbackError(context.error)
      }
      await this.gameplayRepository.cancelOrder({ context: context.value, orderId }, tx)
    })
    if (Result.isSuccess(result)) {
      return result
    }
    if (result.error instanceof CancelOrderRollbackError) {
      return Result.Failure(result.error.code)
    }
    this.logger.error("Could not cancel order", { error: result.error })
    return Result.Failure(CancelOrderError.UNKNOWN)
  }
}
