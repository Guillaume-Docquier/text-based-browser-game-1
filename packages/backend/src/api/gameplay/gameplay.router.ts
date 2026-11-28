import { PlayerViewSchema } from "#api/gameplay/PlayerView.ts"
import { TurnStateStreamSchema } from "#api/gameplay/TurnState.ts"
import { UpdateReadinessErrorResponses } from "#api/gameplay/updateReadiness.error.ts"
import { NO_OUTPUT, type Trpc, toTrpcOutput } from "#api/trpc.ts"
import { ClaimPlanetCommandSchema } from "./claimPlanet.command.ts"
import { ClaimPlanetErrorResponses } from "./claimPlanet.error.ts"
import type { ClaimPlanetUseCase } from "./claimPlanet.useCase.ts"
import { ConstructionCommandSchema } from "./construction.command.ts"
import { ConstructionErrorResponses } from "./construction.error.ts"
import type { ConstructionUseCase } from "./construction.useCase.ts"
import { GetPlayerViewErrorResponses } from "./getPlayerView.error.ts"
import { GetPlayerViewQuerySchema } from "./getPlayerView.query.ts"
import type { GetPlayerViewUseCase } from "./getPlayerView.useCase.ts"
import { GetTurnStateErrorResponses } from "./getTurnState.error.ts"
import { GetTurnStateQuerySchema } from "./getTurnState.query.ts"
import type { GetTurnStateUseCase } from "./getTurnState.useCase.ts"
import { LoadItemsCommandSchema } from "./loadItems.command.ts"
import { LoadItemsErrorResponses } from "./loadItems.error.ts"
import type { LoadItemsUseCase } from "./loadItems.useCase.ts"
import { MoveShipCommandSchema } from "./moveShip.command.ts"
import { MoveShipErrorResponses } from "./moveShip.error.ts"
import type { MoveShipUseCase } from "./moveShip.useCase.ts"
import { RefineItemsCommandSchema } from "./refineItems.command.ts"
import { RefineItemsErrorResponses } from "./refineItems.error.ts"
import type { RefineItemsUseCase } from "./refineItems.useCase.ts"
import { ReleaseItemsCommandSchema } from "./releaseItems.command.ts"
import { ReleaseItemsErrorResponses } from "./releaseItems.error.ts"
import type { ReleaseItemsUseCase } from "./releaseItems.useCase.ts"
import { SetMineOutputCommandSchema } from "./setMineOutput.command.ts"
import { SetMineOutputErrorResponses } from "./setMineOutput.error.ts"
import type { SetMineOutputUseCase } from "./setMineOutput.useCase.ts"
import { ShipbuildCommandSchema } from "./shipbuild.command.ts"
import { ShipbuildErrorResponses } from "./shipbuild.error.ts"
import type { ShipbuildUseCase } from "./shipbuild.useCase.ts"
import { UnloadItemsCommandSchema } from "./unloadItems.command.ts"
import { UnloadItemsErrorResponses } from "./unloadItems.error.ts"
import type { UnloadItemsUseCase } from "./unloadItems.useCase.ts"
import { UpdateReadinessCommandSchema } from "./updateReadiness.command.ts"
import type { UpdateReadinessUseCase } from "./updateReadiness.useCase.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let trpc inference do the work
export function createGameplayRouter({
  trpc,
  getPlayerViewUseCase,
  getTurnStateUseCase,
  updateReadinessUseCase,
  shipbuildUseCase,
  constructionUseCase,
  moveShipUseCase,
  setMineOutputUseCase,
  claimPlanetUseCase,
  refineItemsUseCase,
  releaseItemsUseCase,
  loadItemsUseCase,
  unloadItemsUseCase,
}: {
  trpc: Trpc
  getPlayerViewUseCase: GetPlayerViewUseCase
  getTurnStateUseCase: GetTurnStateUseCase
  setMineOutputUseCase: SetMineOutputUseCase
  claimPlanetUseCase: ClaimPlanetUseCase
  refineItemsUseCase: RefineItemsUseCase
  releaseItemsUseCase: ReleaseItemsUseCase
  loadItemsUseCase: LoadItemsUseCase
  unloadItemsUseCase: UnloadItemsUseCase
  moveShipUseCase: MoveShipUseCase
  shipbuildUseCase: ShipbuildUseCase
  constructionUseCase: ConstructionUseCase
  updateReadinessUseCase: UpdateReadinessUseCase
}) {
  return trpc.router({
    setMineOutput: trpc.inGameProcedure
      .input(SetMineOutputCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(setMineOutputUseCase.execute(input, { playerId }), SetMineOutputErrorResponses),
      ),
    claimPlanet: trpc.inGameProcedure
      .input(ClaimPlanetCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(claimPlanetUseCase.execute(input, { playerId }), ClaimPlanetErrorResponses),
      ),
    refineItems: trpc.inGameProcedure
      .input(RefineItemsCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(refineItemsUseCase.execute(input, { playerId }), RefineItemsErrorResponses),
      ),
    releaseItems: trpc.inGameProcedure
      .input(ReleaseItemsCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(releaseItemsUseCase.execute(input, { playerId }), ReleaseItemsErrorResponses),
      ),
    loadItems: trpc.inGameProcedure
      .input(LoadItemsCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) => await toTrpcOutput(loadItemsUseCase.execute(input, { playerId }), LoadItemsErrorResponses),
      ),
    unloadItems: trpc.inGameProcedure
      .input(UnloadItemsCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(unloadItemsUseCase.execute(input, { playerId }), UnloadItemsErrorResponses),
      ),
    moveShip: trpc.inGameProcedure
      .input(MoveShipCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) => await toTrpcOutput(moveShipUseCase.execute(input, { playerId }), MoveShipErrorResponses),
      ),
    shipbuild: trpc.inGameProcedure
      .input(ShipbuildCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) => await toTrpcOutput(shipbuildUseCase.execute(input, { playerId }), ShipbuildErrorResponses),
      ),
    construction: trpc.inGameProcedure
      .input(ConstructionCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(constructionUseCase.execute(input, { playerId }), ConstructionErrorResponses),
      ),
    updateReadiness: trpc.inGameProcedure
      .input(UpdateReadinessCommandSchema)
      .output(NO_OUTPUT)
      .mutation(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(updateReadinessUseCase.execute(input, { playerId }), UpdateReadinessErrorResponses),
      ),

    turnState: trpc.inGameProcedure
      .input(GetTurnStateQuerySchema)
      .output(TurnStateStreamSchema)
      .subscription(async function* ({ input, signal }) {
        for await (const snapshot of getTurnStateUseCase.execute(input, signal)) {
          yield await toTrpcOutput(snapshot, GetTurnStateErrorResponses)
        }
      }),

    getPlayerView: trpc.inGameProcedure
      .input(GetPlayerViewQuerySchema)
      .output(PlayerViewSchema)
      .query(
        async ({ input, ctx: { playerId } }) =>
          await toTrpcOutput(getPlayerViewUseCase.execute(input, { playerId }), GetPlayerViewErrorResponses),
      ),
  })
}
