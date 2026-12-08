import type { Logger, Result } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { CancelOrderCommand } from "./cancelOrder.command.ts"
import { changeOrderResult, type ChangeOrderError } from "./changeOrder.error.ts"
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

  public async execute(command: CancelOrderCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, ChangeOrderError>> {
    const result = await this.createTransaction(async (tx) => {
      await this.gameplayRepository.lockTurnForOrderChange({ gameId: command.gameId, turn: command.turn, playerId }, tx)
      await this.gameplayRepository.cancelOrder({ ...command, playerId }, tx)
    })
    return changeOrderResult(result, this.logger)
  }
}
