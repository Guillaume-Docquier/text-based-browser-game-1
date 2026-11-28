import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canLoadAt, loadSelection } from "shared/domain/world/ships/LoadOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { LoadItemsCommand } from "./loadItems.command.ts"
import { LoadItemsRollbackError, type LoadItemsError } from "./loadItems.error.ts"

export class LoadItemsUseCase {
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
    this.logger = logger.child({ scope: "load-items-use-case" })
  }
  public async execute(command: LoadItemsCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, LoadItemsError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new LoadItemsRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        if (!(await this.gameplayRepository.cancelLoad(locked, playerId, command.orderId, tx))) {
          throw new LoadItemsRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const selection = { playerId, planetId: command.planetId, itemIds: command.itemIds }
      const { ship, owner, items, committed, reserved } = await this.gameplayRepository.getLoadInputs(locked, selection, command.shipId, tx)
      if (reserved || ship === undefined || !canLoadAt(ship, playerId, command.planetId, owner)) {
        throw new LoadItemsRollbackError("SELECTION_UNAVAILABLE")
      }
      const chosen = loadSelection(command.itemIds, command.planetId, owner === playerId, turn, items, committed, ship.freeSlots)
      if (chosen === undefined) {
        throw new LoadItemsRollbackError("SELECTION_UNAVAILABLE")
      }
      await this.gameplayRepository.submitLoad(locked, { playerId, shipId: ship.id, planetId: command.planetId, items: chosen }, tx)
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof LoadItemsRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not update cargo order", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
