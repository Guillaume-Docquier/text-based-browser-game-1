import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canUnload } from "shared/domain/world/ships/UnloadOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { UnloadItemsCommand } from "./unloadItems.command.ts"
import { UnloadItemsRollbackError, type UnloadItemsError } from "./unloadItems.error.ts"

export class UnloadItemsUseCase {
  private readonly gameplayRepository: GameplayRepository
  private readonly createTransaction: CreateTransaction
  private readonly logger: Logger
  public constructor({
    gameplayRepository,
    createTransaction,
    logger,
  }: {
    gameplayRepository: GameplayRepository
    createTransaction: CreateTransaction
    logger: Logger
  }) {
    this.gameplayRepository = gameplayRepository
    this.createTransaction = createTransaction
    this.logger = logger.child({ scope: "unload-items-use-case" })
  }
  public async execute(command: UnloadItemsCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, UnloadItemsError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new UnloadItemsRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        if (!(await this.gameplayRepository.cancelUnload(locked, playerId, command.orderId, tx))) {
          throw new UnloadItemsRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const { shipId, destination, itemIds, pile } = command
      const order = { shipId, destination, itemIds, pile, playerId }
      const { ship, owner, reserved } = await this.gameplayRepository.getUnloadInputs(locked, playerId, shipId, destination, tx)
      if (reserved || !canUnload(order, playerId, ship, owner)) {
        throw new UnloadItemsRollbackError("SELECTION_UNAVAILABLE")
      }
      await this.gameplayRepository.submitUnload(locked, order, tx)
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof UnloadItemsRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not update cargo order", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
