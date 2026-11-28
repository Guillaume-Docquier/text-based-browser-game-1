import { branded, type Logger, Result } from "@guillaume-docquier/tools-ts"
import type { AccountId } from "shared/domain/accounts/AccountId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { GameDetails } from "./GameDetails.ts"
import type { GamesRepository, GameDetailsWithoutOps } from "./games.repository.ts"
import type { GetGameByIdError } from "./getGameById.error.ts"
import type { GetGameByIdQuery } from "./getGameById.query.ts"

export class GetGameDetailsUseCase {
  private readonly logger: Logger
  private readonly gamesRepository: GamesRepository

  public constructor({ logger, gamesRepository }: { logger: Logger; gamesRepository: GamesRepository }) {
    this.logger = logger.child({ scope: "get-game-details-use-case" })
    this.gamesRepository = gamesRepository
  }

  public async execute(
    { gameId }: GetGameByIdQuery,
    { accountId }: { accountId: AccountId | undefined },
  ): Promise<Result<GameDetails, GetGameByIdError>> {
    const playerId = accountId === undefined ? undefined : branded<PlayerId>(accountId)
    const getGameDetailsResult = await this.gamesRepository.getGameDetails({ gameId })
    if (Result.isFailure(getGameDetailsResult)) {
      this.logger.error("Could not get game by id", { gameId, accountId, error: getGameDetailsResult.error })
      return getGameDetailsResult
    }

    const gameModel = getGameDetailsResult.value

    return Result.Success(toGameDetails({ gameModel, playerId }))
  }
}

function toGameDetails({ gameModel, playerId }: { gameModel: GameDetailsWithoutOps; playerId: PlayerId | undefined }): GameDetails {
  const { status, players, creator } = gameModel
  const member = players.some((player) => player.id === playerId)
  const lobby = status === GameStatus.WAITING_FOR_PLAYERS || status === GameStatus.READY_TO_START
  const started = status === GameStatus.IN_PROGRESS || status === GameStatus.ENDED
  const isCreator = creator.id === playerId

  return {
    ...gameModel,
    canJoin: playerId !== undefined && status === GameStatus.WAITING_FOR_PLAYERS && !member,
    canLeave: lobby && member && !isCreator,
    canStart: lobby && isCreator,
    canOpen: started && member,
  }
}
