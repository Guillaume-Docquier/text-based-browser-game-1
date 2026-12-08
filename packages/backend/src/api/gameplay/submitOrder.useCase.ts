import { randomUUID } from "node:crypto"
import type { Logger, Result } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { OrderIdSchema, type OrderId } from "shared/domain/orders/OrderId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import { changeOrderResult, type ChangeOrderError } from "./changeOrder.error.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { SubmitOrderCommand } from "./submitOrder.command.ts"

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

  public async execute(
    command: SubmitOrderCommand,
    { playerId }: { playerId: PlayerId },
  ): Promise<Result<{ id: OrderId }, ChangeOrderError>> {
    const result = await this.createTransaction(async (tx) => {
      await this.gameplayRepository.lockTurnForOrderChange({ gameId: command.gameId, turn: command.turn, playerId }, tx)
      const id = typedParse(OrderIdSchema, randomUUID())
      await this.gameplayRepository.insertOrder({ ...command, playerId, id }, tx)
      return { id }
    })
    return changeOrderResult(result, this.logger)
  }
}
