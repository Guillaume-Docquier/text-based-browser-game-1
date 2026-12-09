import { type Logger, Result } from "@guillaume-docquier/tools-ts"
import { OrderId } from "shared/domain/orders/OrderId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { SubmitOrderCommand } from "./submitOrder.command.ts"
import { SubmitOrderError, SubmitOrderRollbackError } from "./submitOrder.error.ts"

export class SubmitOrderUseCase {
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
    this.logger = logger.child({ scope: "submit-order" })
    this.gameplayRepository = gameplayRepository
    this.createTransaction = createTransaction
  }

  public async execute(command: SubmitOrderCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, SubmitOrderError>> {
    const { gameId, turn, ...orderDetails } = command
    const result = await this.createTransaction(async (tx) => {
      const context = await this.gameplayRepository.getOrdersForUpdate({ gameId, turn, playerId }, tx)
      if (Result.isFailure(context)) {
        throw new SubmitOrderRollbackError(context.error)
      }
      await this.gameplayRepository.insertOrder({ context: context.value, id: OrderId.create(), ...orderDetails }, tx)
    })
    if (Result.isSuccess(result)) {
      return result
    }
    if (result.error instanceof SubmitOrderRollbackError) {
      return Result.Failure(result.error.code)
    }
    this.logger.error("Could not submit order", { error: result.error })
    return Result.Failure(SubmitOrderError.UNKNOWN)
  }
}
