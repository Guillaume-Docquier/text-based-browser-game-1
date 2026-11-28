import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canReleaseItems } from "shared/domain/world/ReleaseOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { ReleaseItemsCommand } from "./releaseItems.command.ts"
import { ReleaseItemsRollbackError, type ReleaseItemsError } from "./releaseItems.error.ts"

export class ReleaseItemsUseCase {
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
    this.logger = logger.child({ scope: "release-items-use-case" })
  }
  public async execute(command: ReleaseItemsCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, ReleaseItemsError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new ReleaseItemsRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        if (!(await this.gameplayRepository.cancelRelease(locked, playerId, command.orderId, tx))) {
          throw new ReleaseItemsRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const selection = { playerId, planetId: command.planetId, itemIds: command.itemIds }
      const { owner, items, committed } = await this.gameplayRepository.getReleaseInputs(locked, selection, tx)
      if (!canReleaseItems(selection, owner, turn, items, committed)) {
        throw new ReleaseItemsRollbackError("SELECTION_UNAVAILABLE")
      }
      await this.gameplayRepository.submitRelease(locked, selection, tx)
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof ReleaseItemsRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not update stockpile release", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
