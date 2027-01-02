import { type Logger, Result } from "@guillaume-docquier/tools-ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import { buildBuildingViews } from "./buildBuildingViews.ts"
import { buildGalaxyView } from "./buildGalaxyView.ts"
import { buildShipViews } from "./buildShipViews.ts"
import { GetWorldViewError, GetWorldViewRollbackError } from "./getWorldView.error.ts"
import type { GetWorldViewQuery } from "./getWorldView.query.ts"
import type { GetWorldViewRepository } from "./getWorldView.repository.ts"
import type { WorldView } from "./WorldView.ts"

export class GetWorldViewUseCase {
  private readonly logger: Logger
  private readonly repository: GetWorldViewRepository
  private readonly createTransaction: CreateTransaction

  public constructor({
    logger,
    getWorldViewRepository,
    createTransaction,
  }: {
    logger: Logger
    getWorldViewRepository: GetWorldViewRepository
    createTransaction: CreateTransaction
  }) {
    this.logger = logger.child({ scope: "get-world-view" })
    this.repository = getWorldViewRepository
    this.createTransaction = createTransaction
  }

  public async execute({ gameId }: GetWorldViewQuery, { playerId }: { playerId: PlayerId }): Promise<Result<WorldView, GetWorldViewError>> {
    const worldViewDataResult = await this.createTransaction(
      async (tx) => {
        const turn = await this.repository.getCurrentTurn(gameId, tx)
        if (turn === undefined) {
          throw new GetWorldViewRollbackError(GetWorldViewError.TURN_NOT_FOUND)
        }

        const { player, visibleShipIds } = await this.repository.getPlayer({ gameId, playerId }, tx)
        const opponents = await this.repository.getOpponents({ gameId, playerId }, tx)
        const stars = await this.repository.getStarViews({ gameId, playerId, turn }, tx)
        const planets = await this.repository.getPlanetViews({ gameId, playerId, turn }, tx)
        const visiblePlanets = planets.filter(({ planet }) => planet.state === ObservationState.VISIBLE).map(({ planet }) => planet.id)
        const inventory = await this.repository.getInventory(gameId, visiblePlanets, visibleShipIds, tx)
        const ships = await this.repository.getShips({ gameId, shipIds: visibleShipIds }, tx)

        return { turn, player, opponents, stars, planets, ships, inventory }
      },
      { isolationLevel: "repeatable read" },
    )

    if (Result.isFailure(worldViewDataResult)) {
      if (worldViewDataResult.error instanceof GetWorldViewRollbackError) {
        return Result.Failure(worldViewDataResult.error.code)
      }

      this.logger.error("Could not load world view", { gameId, playerId, error: worldViewDataResult.error })
      return Result.Failure(GetWorldViewError.UNKNOWN)
    }

    const { turn, player, opponents, stars, planets, ships, inventory } = worldViewDataResult.value
    return Result.Success({
      gameId,
      turn,
      player,
      opponents,
      galaxy: buildGalaxyView(stars, planets),
      inventory,
      buildings: buildBuildingViews(planets),
      ships: buildShipViews({ playerId, ships, stars, planets }),
    })
  }
}
