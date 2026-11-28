import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canRefine } from "shared/domain/world/buildings/RefineOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { RefineItemsCommand } from "./refineItems.command.ts"
import { RefineItemsRollbackError, type RefineItemsError } from "./refineItems.error.ts"

export class RefineItemsUseCase {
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
    this.logger = logger.child({ scope: "refine-items-use-case" })
  }
  public async execute(command: RefineItemsCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, RefineItemsError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new RefineItemsRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        if (!(await this.gameplayRepository.cancelRefine(locked, playerId, command.orderId, tx))) {
          throw new RefineItemsRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const selection = {
        playerId,
        planetId: command.planetId,
        itemIds: command.itemIds,
        refineryId: command.refineryId,
        pile: command.pile,
      }
      const { owner, items, committed, refinery, busy } = await this.gameplayRepository.getRefineInputs(locked, selection, tx)
      if (busy || !canRefine(selection, refinery, owner, turn, items, committed)) {
        throw new RefineItemsRollbackError("SELECTION_UNAVAILABLE")
      }
      await this.gameplayRepository.submitRefine(locked, selection, tx)
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof RefineItemsRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not update refinement order", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
